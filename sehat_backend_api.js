// ============================================================================
// SEHAT मित्र - Healthcare Triage Assistant
// Complete Node.js/Express Backend Implementation
// ============================================================================

// ===================== DEPENDENCIES & SETUP =====================

/*
Required npm packages:
npm install express mysql2 bcryptjs jsonwebtoken dotenv cors uuid axios multer sharp
npm install nodemailer twilio socket.io winston redis joi moment compression helmet
npm install express-rate-limit express-async-errors joi swagger-ui-express swagger-jsdoc
*/

const express = require('express');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const cors = require('cors');
const compression = require('compression');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const { v4: uuidv4 } = require('uuid');
const moment = require('moment');
const fs = require('fs');
const path = require('path');
require('dotenv').config();

// ===================== CONFIGURATION =====================

const sqlite3 = require('sqlite3').verbose();
const app = express();
const PORT = process.env.PORT || 5000;

// Database Connection - Using SQLite for testing
const db = new sqlite3.Database('./sehat_healthcare_db.sqlite', (err) => {
  if (err) {
    console.error('Error opening database:', err.message);
  } else {
    console.log('Connected to SQLite database.');
    // Create basic tables for testing
    initializeDatabase();
  }
});

// Initialize basic database structure for testing
function initializeDatabase() {
  db.serialize(() => {
    // Create users table for authentication
    db.run(`CREATE TABLE IF NOT EXISTS users (
      user_id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE,
      email TEXT UNIQUE,
      password_hash TEXT,
      first_name TEXT,
      last_name TEXT,
      user_role TEXT,
      is_verified INTEGER DEFAULT 0,
      is_active INTEGER DEFAULT 1,
      last_login DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Create patients table
    db.run(`CREATE TABLE IF NOT EXISTS patients (
      patient_id INTEGER PRIMARY KEY AUTOINCREMENT,
      uhid TEXT UNIQUE,
      first_name TEXT,
      last_name TEXT,
      age INTEGER,
      gender TEXT,
      date_of_birth DATE,
      blood_group TEXT,
      contact_number TEXT,
      email TEXT,
      address TEXT,
      city TEXT,
      state TEXT,
      pincode TEXT,
      nationality TEXT,
      language_preference TEXT DEFAULT 'en',
      emergency_contact_name TEXT,
      emergency_contact_number TEXT,
      emergency_contact_relation TEXT,
      is_pregnant INTEGER,
      is_disabled INTEGER,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Create patient medical history table
    db.run(`CREATE TABLE IF NOT EXISTS patient_medical_history (
      history_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      condition_id INTEGER,
      condition_name TEXT,
      onset_year INTEGER,
      status TEXT DEFAULT 'Active',
      medication_details TEXT,
      diagnosis_date DATE,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )`);

    // Create patient allergies table
    db.run(`CREATE TABLE IF NOT EXISTS patient_allergies (
      allergy_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      allergen_name TEXT,
      allergen_type TEXT,
      severity TEXT,
      reaction_description TEXT,
      onset_date DATE,
      is_active INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )`);

    // Create patient medications table
    db.run(`CREATE TABLE IF NOT EXISTS patient_medications (
      medication_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      drug_name TEXT,
      dosage TEXT,
      frequency TEXT,
      indication TEXT,
      start_date DATE,
      end_date DATE,
      is_current INTEGER DEFAULT 1,
      prescribed_by_doctor TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )`);

    // Create assessment_symptoms table
    db.run(`CREATE TABLE IF NOT EXISTS assessment_symptoms (
      symptom_detail_id INTEGER PRIMARY KEY AUTOINCREMENT,
      assessment_id INTEGER,
      symptom_id INTEGER,
      symptom_name TEXT,
      reported_severity INTEGER,
      duration_hours INTEGER,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id)
    )`);

    // Create vital_signs table
    db.run(`CREATE TABLE IF NOT EXISTS vital_signs (
      vital_id INTEGER PRIMARY KEY AUTOINCREMENT,
      assessment_id INTEGER,
      patient_id INTEGER,
      heart_rate INTEGER,
      heart_rate_observation TEXT,
      systolic_bp INTEGER,
      diastolic_bp INTEGER,
      temperature_fahrenheit REAL,
      temperature_celsius REAL,
      respiratory_rate INTEGER,
      breathing_difficulty TEXT,
      oxygen_saturation REAL,
      blood_glucose INTEGER,
      consciousness_level TEXT,
      pupil_response TEXT,
      notes TEXT,
      measured_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id),
      FOREIGN KEY (patient_id) REFERENCES patients(patient_id)
    )`);

    // Create triage_assessments table
    db.run(`CREATE TABLE IF NOT EXISTS triage_assessments (
      assessment_id INTEGER PRIMARY KEY AUTOINCREMENT,
      patient_id INTEGER,
      encounter_date DATETIME DEFAULT CURRENT_TIMESTAMP,
      presenting_complaint TEXT,
      symptom_summary TEXT,
      age_reported INTEGER,
      gender_reported TEXT,
      assigned_priority TEXT,
      confidence_score REAL DEFAULT 0.0,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (patient_id) REFERENCES patients (patient_id)
    )`);

    // Create doctors table for queue specs and contact
    db.run(`CREATE TABLE IF NOT EXISTS doctors (
      doctor_id INTEGER PRIMARY KEY AUTOINCREMENT,
      doctor_name TEXT,
      mobile_number TEXT,
      specialization TEXT,
      facility_id INTEGER,
      is_available INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    )`);

    // Create queue management table for patient process and doctor assignment
    db.run(`CREATE TABLE IF NOT EXISTS queue_management (
      queue_id INTEGER PRIMARY KEY AUTOINCREMENT,
      facility_id INTEGER,
      patient_id INTEGER,
      assigned_doctor_id INTEGER,
      priority_level TEXT DEFAULT 'P5',
      status TEXT DEFAULT 'Waiting',
      wait_time_minutes INTEGER DEFAULT 0,
      entry_time DATETIME DEFAULT CURRENT_TIMESTAMP,
      treatment_start_time DATETIME,
      completion_time DATETIME,
      notes TEXT,
      FOREIGN KEY (patient_id) REFERENCES patients (patient_id),
      FOREIGN KEY (assigned_doctor_id) REFERENCES doctors (doctor_id)
    )`);

    // Insert default doctor queue samples
    db.run(`INSERT OR IGNORE INTO doctors (doctor_id, doctor_name, mobile_number, specialization, facility_id, is_available)
      VALUES
        (1, 'Dr. Priya Sharma', '9812345678', 'Emergency Physician', 1, 1),
        (2, 'Dr. Rajesh Kumar', '9812345679', 'General Physician', 1, 1),
        (3, 'Dr. Meera Singh', '9812345680', 'Cardiologist', 1, 1),
        (4, 'Dr. Arjun Patel', '9812345681', 'Neurologist', 1, 1),
        (5, 'Dr. Kavita Rao', '9812345682', 'Pediatrician', 1, 1)
    `);

    console.log('Database tables initialized.');
  });
}

// ===================== MIDDLEWARE =====================

app.use(helmet());
app.use(compression());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));
app.use(cors({
  origin: process.env.FRONTEND_URL || '*',
  credentials: true
}));

// Rate Limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// ===================== UTILITIES =====================

// Logger
const createLogger = () => {
  const logDir = path.join(__dirname, 'logs');
  if (!fs.existsSync(logDir)) fs.mkdirSync(logDir);
  
  return {
    info: (msg, data) => {
      const log = `[${moment().format()}] INFO: ${msg}`;
      console.log(log, data || '');
      appendLog(log);
    },
    error: (msg, err) => {
      const log = `[${moment().format()}] ERROR: ${msg}`;
      console.error(log, err || '');
      appendLog(log);
    }
  };
};

const logger = createLogger();

function appendLog(msg) {
  const logFile = path.join(__dirname, 'logs', `${moment().format('YYYY-MM-DD')}.log`);
  fs.appendFileSync(logFile, msg + '\n');
}

// Health Check Endpoint
app.get('/api/health', async (req, res) => {
  try {
    // Test database connection with SQLite
    const result = await queryOne('SELECT 1 as test');
    res.json({
      status: 'OK',
      database: 'connected',
      type: 'SQLite',
      timestamp: new Date().toISOString()
    });
  } catch (error) {
    logger.error('Database connection failed', error);
    res.status(500).json({
      status: 'ERROR',
      database: 'disconnected',
      type: 'SQLite',
      error: error.message
    });
  }
});

// Authentication Middleware
const authenticate = async (req, res, next) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    if (!token) {
      return res.status(401).json({ error: 'No token provided' });
    }
    
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'secret_key_change_in_production');
    req.user = decoded;
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid token', details: error.message });
  }
};

// Authorization Middleware
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.user_role)) {
      return res.status(403).json({ error: 'Access denied' });
    }
    next();
  };
};

// Database Helper - SQLite version
async function query(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, (err, rows) => {
      if (err) {
        logger.error('Database query error', err);
        reject(err);
      } else {
        resolve(rows);
      }
    });
  });
}

// Helper for single row queries
async function queryOne(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, (err, row) => {
      if (err) {
        logger.error('Database query error', err);
        reject(err);
      } else {
        resolve(row);
      }
    });
  });
}

// Helper for INSERT/UPDATE/DELETE operations
async function execute(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) {
        logger.error('Database execute error', err);
        reject(err);
      } else {
        resolve({ insertId: this.lastID, changes: this.changes });
      }
    });
  });
}

// ============================================================================
// 1. AUTHENTICATION ENDPOINTS
// ============================================================================

/**
 * @route POST /api/auth/register
 * @desc Register new user
 * @access Public
 */
app.post('/api/auth/register', async (req, res) => {
  try {
    const { username, email, password, first_name, last_name, user_role } = req.body;

    // Validate input
    if (!username || !email || !password || !user_role) {
      return res.status(400).json({ error: 'Missing required fields' });
    }

    // Check if user exists
    const existing = await query('SELECT user_id FROM users WHERE email = ? OR username = ?', [email, username]);
    if (existing.length > 0) {
      return res.status(400).json({ error: 'User already exists' });
    }

    // Hash password
    const hashedPassword = await bcrypt.hash(password, 10);

    // Create user
    const result = await execute(
      'INSERT INTO users (username, email, password_hash, first_name, last_name, user_role, is_verified, is_active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
      [username, email, hashedPassword, first_name, last_name, user_role, false, true]
    );

    logger.info(`User registered: ${email}`);

    res.status(201).json({
      message: 'User registered successfully',
      user_id: result.insertId,
      email
    });
  } catch (error) {
    logger.error('Registration error', error);
    res.status(500).json({ error: 'Registration failed', details: error.message });
  }
});

/**
 * @route POST /api/auth/login
 * @desc User login
 * @access Public
 */
app.post('/api/auth/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: 'Email and password required' });
    }

    // Find user
    const users = await query('SELECT * FROM users WHERE email = ?', [email]);
    if (users.length === 0) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    const user = users[0];

    // Verify password
    const isPasswordValid = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordValid) {
      return res.status(401).json({ error: 'Invalid credentials' });
    }

    // Generate token
    const token = jwt.sign(
      {
        user_id: user.user_id,
        email: user.email,
        user_role: user.user_role,
        facility_id: user.facility_id
      },
      process.env.JWT_SECRET || 'secret_key_change_in_production',
      { expiresIn: '24h' }
    );

    // Update last login
    await execute('UPDATE users SET last_login = datetime("now") WHERE user_id = ?', [user.user_id]);

    logger.info(`User logged in: ${email}`);

    res.json({
      message: 'Login successful',
      token,
      user: {
        user_id: user.user_id,
        email: user.email,
        user_role: user.user_role,
        first_name: user.first_name,
        last_name: user.last_name
      }
    });
  } catch (error) {
    logger.error('Login error', error);
    res.status(500).json({ error: 'Login failed', details: error.message });
  }
});

// ============================================================================
// 2. PATIENT ENDPOINTS
// ============================================================================

/**
 * @route POST /api/patients
 * @desc Create new patient
 * @access Authenticated (Doctor, Nurse, Triage Officer)
 */
app.post('/api/patients', authenticate, authorize('Doctor', 'Nurse', 'Triage Officer'), async (req, res) => {
  try {
    const {
      first_name, last_name, age, gender, date_of_birth, blood_group,
      contact_number, email, city, state, language_preference,
      emergency_contact_name, emergency_contact_number, emergency_contact_relation
    } = req.body;

    // Generate UHID
    const uhid = 'UH-' + moment().format('YYYYMMDD') + '-' + uuidv4().slice(0, 8).toUpperCase();

    const result = await execute(
      `INSERT INTO patients (
        uhid, first_name, last_name, age, gender, date_of_birth, blood_group,
        contact_number, email, city, state, language_preference,
        emergency_contact_name, emergency_contact_number, emergency_contact_relation, is_active
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        uhid, first_name, last_name, age, gender, date_of_birth, blood_group,
        contact_number, email, city, state, language_preference,
        emergency_contact_name, emergency_contact_number, emergency_contact_relation, true
      ]
    );

    logger.info(`Patient created: ${uhid}`);

    res.status(201).json({
      message: 'Patient created successfully',
      patient_id: result.insertId,
      uhid
    });
  } catch (error) {
    logger.error('Patient creation error', error);
    res.status(500).json({ error: 'Failed to create patient', details: error.message });
  }
});

/**
 * @route GET /api/patients/:patient_id
 * @desc Get patient details
 * @access Authenticated
 */
app.get('/api/patients/:patient_id', authenticate, async (req, res) => {
  try {
    const { patient_id } = req.params;

    const patient = await query(
      'SELECT * FROM patients WHERE patient_id = ? AND is_active = TRUE',
      [patient_id]
    );

    if (patient.length === 0) {
      return res.status(404).json({ error: 'Patient not found' });
    }

    // Get medical history
    const history = await query(
      'SELECT * FROM patient_medical_history WHERE patient_id = ? AND status = "Active"',
      [patient_id]
    );

    // Get allergies
    const allergies = await query(
      'SELECT * FROM patient_allergies WHERE patient_id = ? AND is_active = TRUE',
      [patient_id]
    );

    // Get medications
    const medications = await query(
      'SELECT * FROM patient_medications WHERE patient_id = ? AND is_current = TRUE',
      [patient_id]
    );

    res.json({
      patient: patient[0],
      medical_history: history,
      allergies,
      medications
    });
  } catch (error) {
    logger.error('Patient retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve patient', details: error.message });
  }
});

/**
 * @route GET /api/patients/search/:query
 * @desc Search patients by name or UHID
 * @access Authenticated
 */
app.get('/api/patients/search/:searchQuery', authenticate, async (req, res) => {
  try {
    const { searchQuery } = req.params;

    const patients = await query(
      'SELECT patient_id, uhid, first_name, last_name, age, gender, contact_number FROM patients WHERE (first_name LIKE ? OR last_name LIKE ? OR uhid LIKE ?) AND is_active = TRUE LIMIT 20',
      [`%${searchQuery}%`, `%${searchQuery}%`, `%${searchQuery}%`]
    );

    res.json({
      count: patients.length,
      patients
    });
  } catch (error) {
    logger.error('Patient search error', error);
    res.status(500).json({ error: 'Search failed', details: error.message });
  }
});

/**
 * @route PUT /api/patients/:patient_id
 * @desc Update patient information
 * @access Authenticated (Doctor, Nurse)
 */
app.put('/api/patients/:patient_id', authenticate, authorize('Doctor', 'Nurse'), async (req, res) => {
  try {
    const { patient_id } = req.params;
    const { first_name, last_name, contact_number, email, language_preference } = req.body;

    await query(
      'UPDATE patients SET first_name = ?, last_name = ?, contact_number = ?, email = ?, language_preference = ?, updated_at = NOW() WHERE patient_id = ?',
      [first_name, last_name, contact_number, email, language_preference, patient_id]
    );

    logger.info(`Patient updated: ${patient_id}`);

    res.json({ message: 'Patient updated successfully' });
  } catch (error) {
    logger.error('Patient update error', error);
    res.status(500).json({ error: 'Failed to update patient', details: error.message });
  }
});

// ============================================================================
// 3. TRIAGE ASSESSMENT ENDPOINTS
// ============================================================================

/**
 * @route POST /api/assessments
 * @desc Create new triage assessment
 * @access Authenticated
 */
app.post('/api/assessments', authenticate, async (req, res) => {
  try {
    const {
      patient_id,
      presenting_complaint,
      symptom_ids,
      age_reported,
      gender_reported,
      onset_type,
      duration_hours,
      pain_severity_scale,
      red_flags,
      comorbidities,
      is_online
    } = req.body;

    // Run triage assessment
    const triageResult = await performTriage(symptom_ids, red_flags, age_reported, comorbidities);

    // Create assessment record
    const result = await query(
      `INSERT INTO triage_assessments (
        patient_id, encounter_date, presenting_complaint, 
        age_reported, gender_reported, onset_type, duration_hours, pain_severity_scale,
        red_flags_detected, comorbidity_factors, assigned_priority, confidence_score,
        assessment_mode, is_online
      ) VALUES (?, NOW(), ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        patient_id,
        presenting_complaint,
        age_reported,
        gender_reported,
        onset_type,
        duration_hours,
        pain_severity_scale,
        JSON.stringify(red_flags || []),
        JSON.stringify(comorbidities || []),
        triageResult.priority,
        triageResult.confidence,
        'Chat',
        is_online !== false
      ]
    );

    const assessmentId = result.insertId;

    // Record symptoms
    for (const symptomId of symptom_ids || []) {
      await query(
        'INSERT INTO assessment_symptoms (assessment_id, symptom_id) VALUES (?, ?)',
        [assessmentId, symptomId]
      );
    }

    logger.info(`Assessment created: ${assessmentId}, Priority: ${triageResult.priority}`);

    // If P1, trigger emergency alert
    if (triageResult.priority === 'P1') {
      await createEmergencyAlert(patient_id, assessmentId);
    }

    res.status(201).json({
      message: 'Assessment completed',
      assessment_id: assessmentId,
      priority: triageResult.priority,
      confidence_score: triageResult.confidence,
      recommended_actions: triageResult.actions
    });
  } catch (error) {
    logger.error('Assessment error', error);
    res.status(500).json({ error: 'Assessment failed', details: error.message });
  }
});

// ========== NEW: chat-based assessment endpoint (frontend integration) ==========

/**
 * @route POST /api/assessments/chat
 * @desc Advanced chat-based patient assessment with contextual analysis
 * @access Authenticated
 */
app.post('/api/assessments/chat', authenticate, async (req, res) => {
  try {
    const { patient_id, message, age_reported, gender_reported, vital_data, conversation_history = [] } = req.body;

    if (!message || message.trim().length < 3) {
      return res.status(400).json({ error: 'Message is required for chat assessment' });
    }

    // Advanced: Parse symptom text with NLP-enhanced analysis
    const parsedSymptoms = parseSymptomText(message);
    const symptomIds = parsedSymptoms.symptom_ids;
    const symptomSummary = parsedSymptoms.summary;

    // Get patient's existing medical data if patient_id is provided
    let patientMedicalData = null;
    if (patient_id) {
      patientMedicalData = await getPatientMedicalContext(patient_id);
    }

    // Perform enhanced triage
    const triageResult = await performTriage(
      symptomIds,
      parsedSymptoms.red_flags,
      age_reported,
      parsedSymptoms.comorbidities,
      parsedSymptoms
    );

    // Check for allergies and drug interactions if patient record exists
    let allergyWarnings = [];
    if (patientMedicalData && patientMedicalData.allergies.length > 0) {
      allergyWarnings = checkAllergyInteractions(patientMedicalData.allergies, triageResult.actions);
    }

    // Create triage assessment record with enhanced data
    const result = await execute(
      `INSERT INTO triage_assessments (
        patient_id, encounter_date, presenting_complaint, symptom_summary,
        age_reported, gender_reported, assigned_priority, confidence_score,
        assessment_mode, is_online, notes
      ) VALUES (?, datetime('now'), ?, ?, ?, ?, ?, ?, 'Chat', ?, ?)`,
      [
        patient_id || null,
        message,
        symptomSummary,
        age_reported || null,
        gender_reported || null,
        triageResult.priority,
        triageResult.confidence,
        true,
        JSON.stringify({
          vital_data: vital_data || null,
          conversation_history: conversation_history.slice(-3), // Keep last 3 messages
          triageFactors: triageResult.triageFactors,
          allergyWarnings
        })
      ]
    );

    const assessmentId = result.insertId;

    // Persist symptoms into assessment_symptoms table
    for (const symptomName of parsedSymptoms.symptom_names) {
      await execute(
        `INSERT INTO assessment_symptoms (assessment_id, symptom_name, noted_severity, created_at)
         VALUES (?, ?, ?, datetime('now'))`,
        [assessmentId, symptomName, parsedSymptoms.maxSeverity || 'moderate']
      );
    }

    // If vitals are provided, validate and record them
    let vitalValidation = null;
    if (vital_data) {
      vitalValidation = validateVitalSigns(vital_data, age_reported, gender_reported);
      
      if (vitalValidation.abnormalities.length > 0) {
        // Adjust priority if critical vitals are found
        if (vitalValidation.hasCriticalAbnormality && triageResult.priority !== 'P1') {
          triageResult.priority = 'P1';
          triageResult.confidence = Math.min(triageResult.confidence + 0.1, 0.99);
        }
      }
      
      // Record vitals
      if (vital_data.heart_rate || vital_data.systolic_bp || vital_data.temperature_fahrenheit) {
        await execute(
          `INSERT INTO vital_signs (
            assessment_id, patient_id, heart_rate, systolic_bp, diastolic_bp,
            temperature_fahrenheit, temperature_celsius, respiratory_rate,
            oxygen_saturation, blood_glucose, measured_at, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
          [
            assessmentId,
            patient_id || null,
            vital_data.heart_rate || null,
            vital_data.systolic_bp || null,
            vital_data.diastolic_bp || null,
            vital_data.temperature_fahrenheit || null,
            vital_data.temperature_fahrenheit ? (vital_data.temperature_fahrenheit - 32) * 5 / 9 : null,
            vital_data.respiratory_rate || null,
            vital_data.oxygen_saturation || null,
            vital_data.blood_glucose || null
          ]
        );
      }
    }

    // Trigger emergency alert for P1 priority
    if (triageResult.priority === 'P1') {
      await createEmergencyAlert(patient_id, assessmentId);
    }

    // Enhanced response with detailed analysis
    res.status(201).json({
      success: true,
      message: 'Chat assessment completed successfully',
      assessment: {
        assessment_id: assessmentId,
        priority: triageResult.priority,
        confidence_score: Math.round(triageResult.confidence * 100), // Return as percentage
        priority_description: getPriorityDescription(triageResult.priority),
        triage_factors: triageResult.triageFactors
      },
      analysis: {
        symptoms: {
          reported: parsedSymptoms.symptom_names,
          count: parsedSymptoms.symptomCount,
          max_severity: parsedSymptoms.maxSeverity,
          by_category: parsedSymptoms.symptomsByCategory
        },
        red_flags_detected: parsedSymptoms.red_flags.length > 0 ? parsedSymptoms.red_flags : 'None detected',
        comorbidities: parsedSymptoms.comorbidities.length > 0 ? parsedSymptoms.comorbidities : 'None reported'
      },
      clinical_actions: triageResult.actions,
      warnings: {
        allergy_interactions: allergyWarnings,
        vital_abnormalities: vitalValidation ? vitalValidation.abnormalities : [],
        critical_findings: vitalValidation ? vitalValidation.criticalFindings : []
      },
      recommendations: getDetailedRecommendations(triageResult.priority, parsedSymptoms, vitalValidation)
    });
  } catch (error) {
    logger.error('Chat assessment error', error);
    res.status(500).json({
      success: false,
      error: 'Chat assessment failed',
      details: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred'
    });
  }
});

/**
 * @route POST /api/assessments/chat-context
 * @desc Perform contextual chat assessment with full conversation history
 * @access Public (Optional authentication)
 */
app.post('/api/assessments/chat-context', async (req, res) => {
  try {
    const { patient_id, context, conversation_history } = req.body;

    if (!context || !context.symptoms) {
      return res.status(400).json({ error: 'Symptoms are required' });
    }

    // Extract data from context
    const {
      symptoms,
      duration,
      severity,
      riskFactors,
      medications
    } = context;

    // Parse symptoms
    const parsedSymptoms = parseSymptomText(symptoms);
    
    // Calculate priority with advanced logic
    let priority = performTriageWithContext({ symptoms, duration, severity, riskFactors, medications, parsedSymptoms });

    // Create assessment record
    const result = await execute(
      `INSERT INTO triage_assessments (
        patient_id, encounter_date, presenting_complaint, symptom_summary,
        assigned_priority, confidence_score, notes
      ) VALUES (?, datetime('now'), ?, ?, ?, ?, ?)`,
      [
        patient_id || null,
        symptoms,
        `${symptoms} | Duration: ${duration} | Severity: ${severity}`,
        priority,
        0.85, // Default confidence for contextual assessment
        JSON.stringify({ duration, severity, riskFactors, medications, conversation_history })
      ]
    );

    const assessmentId = result.insertId;

    // Generate personalized explanation
    const explanation = generateContextualExplanation(context, priority);

    res.status(201).json({
      success: true,
      assessment_id: assessmentId,
      priority,
      explanation,
      context_summary: {
        symptoms,
        duration,
        severity,
        risk_factors: riskFactors,
        medications
      },
      message: 'Contextual assessment completed with full conversation history'
    });
  } catch (error) {
    logger.error('Contextual chat assessment error', error);
    res.status(500).json({
      success: false,
      error: 'Contextual chat assessment failed',
      details: process.env.NODE_ENV === 'development' ? error.message : 'An error occurred'
    });
  }
});

// ===================== HELPER: Contextual Triage Function =====================
function performTriageWithContext(data) {
  const { symptoms, duration, severity, riskFactors, medications, parsedSymptoms } = data;
  let priority = 'P4';

  // Check emergency keywords (P1)
  const emergencyKeywords = ['chest pain', 'heart attack', 'unconscious', 'not breathing', 'severe bleeding', 'seizure'];
  if (emergencyKeywords.some(k => symptoms.toLowerCase().includes(k))) {
    return 'P1';
  }

  // Check urgent keywords (P2)
  const urgentKeywords = ['severe pain', 'head injury', 'high fever', 'vomiting blood', 'difficulty breathing'];
  if (urgentKeywords.some(k => symptoms.toLowerCase().includes(k))) {
    priority = 'P2';
  }

  // Adjust based on duration
  if (duration && (duration.toLowerCase().includes('hour') || duration.toLowerCase().includes('day'))) {
    if (priority === 'P5') priority = 'P4';
    if (priority === 'P4') priority = 'P3';
  }

  // Adjust based on severity
  if (severity) {
    const severityNum = parseInt(severity);
    if (severityNum >= 7 && priority > 'P3') priority = 'P3';
    if (severityNum >= 8 && priority > 'P2') priority = 'P2';
  }

  // Check risk factors
  if (riskFactors && riskFactors.toLowerCase() !== 'none') {
    const riskKeywords = ['diabetes', 'heart disease', 'cancer', 'elderly', 'pregnant', 'immunocompromised'];
    if (riskKeywords.some(k => riskFactors.toLowerCase().includes(k)) && priority > 'P2') {
      priority = String.fromCharCode(priority.charCodeAt(1) - 1); // Bump up priority
    }
  }

  return priority;
}

// ===================== HELPER: Generate Contextual Explanation =====================
function generateContextualExplanation(context, priority) {
  const { symptoms, duration, severity, riskFactors } = context;
  
  let explanation = '';

  if (priority === 'P1') {
    explanation = '🚨 <strong>IMMEDIATE EMERGENCY</strong> — This requires immediate medical attention.';
  } else if (priority === 'P2') {
    explanation = '⚠️ <strong>URGENT</strong> — Please seek medical care as soon as possible.';
  } else if (priority === 'P3') {
    explanation = '🟡 <strong>NEEDS ATTENTION</strong> — Schedule a medical appointment within 2-4 hours.';
  } else if (priority === 'P4') {
    explanation = '🟢 <strong>ROUTINE CARE</strong> — Can be managed with routine healthcare.';
  } else {
    explanation = '🔵 <strong>SELF-CARE ADVISED</strong> — Monitor at home and seek care if needed.';
  }

  if (severity && parseInt(severity) >= 8) {
    explanation += ' High pain level noted.';
  }

  if (riskFactors && riskFactors.toLowerCase() !== 'none') {
    explanation += ` Risk factors identified: ${riskFactors}.`;
  }

  return explanation;
}

/**
 * @route GET /api/assessments/chat/history/:patient_id
 * @desc Get chat assessment history for a patient
 * @access Authenticated
 */
app.get('/api/assessments/chat/history/:patient_id', authenticate, async (req, res) => {
  try {
    const { patient_id } = req.params;
    const limit = parseInt(req.query.limit) || 10;

    const assessments = await query(
      `SELECT 
        assessment_id, encounter_date, presenting_complaint, assigned_priority,
        confidence_score, symptom_summary
       FROM triage_assessments
       WHERE patient_id = ? AND assessment_mode = 'Chat'
       ORDER BY encounter_date DESC
       LIMIT ?`,
      [patient_id, limit]
    );

    res.json({
      success: true,
      count: assessments.length,
      history: assessments
    });
  } catch (error) {
    logger.error('Chat history retrieval error', error);
    res.status(500).json({ success: false, error: 'Failed to retrieve history' });
  }
});

/**
 * @route GET /api/assessments/:assessment_id
 * @desc Get assessment details
 * @access Authenticated
 */
app.get('/api/assessments/:assessment_id', authenticate, async (req, res) => {
  try {
    const { assessment_id } = req.params;

    const assessment = await query(
      'SELECT * FROM triage_assessments WHERE assessment_id = ?',
      [assessment_id]
    );

    if (assessment.length === 0) {
      return res.status(404).json({ error: 'Assessment not found' });
    }

    // Get symptoms
    const symptoms = await query(
      `SELECT s.*, asm.reported_severity 
       FROM assessment_symptoms asm
       JOIN symptom_master s ON asm.symptom_id = s.symptom_id
       WHERE asm.assessment_id = ?`,
      [assessment_id]
    );

    // Get vitals
    const vitals = await query(
      'SELECT * FROM vital_signs WHERE assessment_id = ?',
      [assessment_id]
    );

    // Get actions
    const actions = await query(
      'SELECT * FROM assessment_actions WHERE assessment_id = ?',
      [assessment_id]
    );

    res.json({
      assessment: assessment[0],
      symptoms,
      vitals: vitals[0] || null,
      actions
    });
  } catch (error) {
    logger.error('Assessment retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve assessment', details: error.message });
  }
});

/**
 * @route GET /api/assessments/patient/:patient_id
 * @desc Get patient's assessment history
 * @access Authenticated
 */
app.get('/api/assessments/patient/:patient_id', authenticate, async (req, res) => {
  try {
    const { patient_id } = req.params;
    const limit = req.query.limit || 20;

    const assessments = await query(
      `SELECT assessment_id, encounter_date, presenting_complaint, assigned_priority, 
              confidence_score, assessment_mode
       FROM triage_assessments 
       WHERE patient_id = ? 
       ORDER BY encounter_date DESC 
       LIMIT ?`,
      [patient_id, parseInt(limit)]
    );

    res.json({
      count: assessments.length,
      assessments
    });
  } catch (error) {
    logger.error('Assessment history error', error);
    res.status(500).json({ error: 'Failed to retrieve history', details: error.message });
  }
});

// ============================================================================
// 4. VITAL SIGNS ENDPOINTS
// ============================================================================

/**
 * @route POST /api/vitals
 * @desc Record vital signs
 * @access Authenticated (Nurse, Paramedic)
 */
app.post('/api/vitals', authenticate, authorize('Nurse', 'Paramedic', 'Doctor'), async (req, res) => {
  try {
    const {
      assessment_id,
      patient_id,
      heart_rate,
      heart_rate_observation,
      systolic_bp,
      diastolic_bp,
      temperature_fahrenheit,
      respiratory_rate,
      breathing_difficulty,
      oxygen_saturation,
      blood_glucose
    } = req.body;

    // Convert temperature if needed
    const temp_celsius = temperature_fahrenheit ? (temperature_fahrenheit - 32) * 5 / 9 : null;

    const result = await query(
      `INSERT INTO vital_signs (
        assessment_id, patient_id, heart_rate, heart_rate_observation,
        systolic_bp, diastolic_bp, temperature_fahrenheit, temperature_celsius,
        respiratory_rate, breathing_difficulty, oxygen_saturation, blood_glucose,
        measured_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NOW())`,
      [
        assessment_id, patient_id, heart_rate, heart_rate_observation,
        systolic_bp, diastolic_bp, temperature_fahrenheit, temp_celsius,
        respiratory_rate, breathing_difficulty, oxygen_saturation, blood_glucose
      ]
    );

    logger.info(`Vitals recorded: Assessment ${assessment_id}`);

    res.status(201).json({
      message: 'Vitals recorded successfully',
      vital_id: result.insertId
    });
  } catch (error) {
    logger.error('Vitals recording error', error);
    res.status(500).json({ error: 'Failed to record vitals', details: error.message });
  }
});

/**
 * @route GET /api/vitals/:assessment_id
 * @desc Get vital signs for assessment
 * @access Authenticated
 */
app.get('/api/vitals/:assessment_id', authenticate, async (req, res) => {
  try {
    const { assessment_id } = req.params;

    const vitals = await query(
      'SELECT * FROM vital_signs WHERE assessment_id = ? ORDER BY measured_at DESC LIMIT 5',
      [assessment_id]
    );

    res.json({
      count: vitals.length,
      vitals
    });
  } catch (error) {
    logger.error('Vitals retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve vitals', details: error.message });
  }
});

// ============================================================================
// 5. QUEUE MANAGEMENT ENDPOINTS
// ============================================================================

/**
 * @route GET /api/queue/:facility_id
 * @desc Get current queue for facility
 * @access Authenticated
 */
app.get('/api/queue/:facility_id', authenticate, async (req, res) => {
  try {
    const { facility_id } = req.params;

    const queue = await query(
      `SELECT q.*, p.first_name AS patient_first_name, p.last_name AS patient_last_name, p.uhid,
              d.doctor_name, d.mobile_number AS doctor_mobile, d.specialization
       FROM queue_management q
       LEFT JOIN patients p ON q.patient_id = p.patient_id
       LEFT JOIN doctors d ON q.assigned_doctor_id = d.doctor_id
       WHERE q.facility_id = ? AND q.status IN ('Waiting', 'In Progress')
       ORDER BY CASE q.priority_level
                  WHEN 'P1' THEN 1 WHEN 'P2' THEN 2 WHEN 'P3' THEN 3
                  WHEN 'P4' THEN 4 WHEN 'P5' THEN 5 ELSE 6 END,
                q.entry_time ASC`,
      [facility_id]
    );

    const stats = {
      total_waiting: queue.filter(q => q.status === 'Waiting').length,
      in_progress: queue.filter(q => q.status === 'In Progress').length,
      p1_count: queue.filter(q => q.priority_level === 'P1').length,
      p2_count: queue.filter(q => q.priority_level === 'P2').length,
      avg_wait_time: queue.length > 0
        ? Math.round(queue.reduce((sum, q) => sum + (q.wait_time_minutes || 0), 0) / queue.length)
        : 0
    };

    res.json({
      queue,
      statistics: stats
    });
  } catch (error) {
    logger.error('Queue retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve queue', details: error.message });
  }
});

// Get all doctors and their queue/capacity status
app.get('/api/doctors', authenticate, async (req, res) => {
  try {
    const doctors = await query('SELECT * FROM doctors ORDER BY specialization, doctor_name');
    res.json({ count: doctors.length, doctors });
  } catch (error) {
    logger.error('Doctor list retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve doctors', details: error.message });
  }
});

// Structured doctor queue view with each specialist load
app.get('/api/doctor-queues', authenticate, async (req, res) => {
  try {
    const doctors = await query('SELECT * FROM doctors ORDER BY specialization, doctor_name');
    const queues = await query(
      `SELECT d.doctor_id, d.doctor_name, d.specialization, d.mobile_number,
              COUNT(q.queue_id) AS active_cases
       FROM doctors d
       LEFT JOIN queue_management q ON d.doctor_id = q.assigned_doctor_id AND q.status = 'In Progress'
       GROUP BY d.doctor_id, d.doctor_name, d.specialization, d.mobile_number`
    );

    const doctorsBySpecialization = {};
    queues.forEach(row => {
      if (!doctorsBySpecialization[row.specialization]) {
        doctorsBySpecialization[row.specialization] = [];
      }
      doctorsBySpecialization[row.specialization].push({
        doctor_id: row.doctor_id,
        doctor_name: row.doctor_name,
        mobile_number: row.mobile_number,
        active_cases: row.active_cases
      });
    });

    res.json({
      total_doctors: doctors.length,
      doctor_queues: doctorsBySpecialization
    });
  } catch (error) {
    logger.error('Doctor queue retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve doctor queues', details: error.message });
  }
});

/**
 * @route PUT /api/queue/:queue_id/status
 * @desc Update queue status
 * @access Authenticated (Doctor, Nurse)
 */
app.put('/api/queue/:queue_id/status', authenticate, authorize('Doctor', 'Nurse'), async (req, res) => {
  try {
    const { queue_id } = req.params;
    const { status, assigned_doctor_id } = req.body;

    if (!['Waiting', 'In Progress', 'Completed', 'Transferred', 'Left'].includes(status)) {
      return res.status(400).json({ error: 'Invalid status' });
    }

    const updateData = [status];
    let updateQuery = 'UPDATE queue_management SET status = ?';

    if (status === 'In Progress') {
      updateQuery += ', treatment_start_time = NOW()';
      if (assigned_doctor_id) {
        updateQuery += ', assigned_doctor_id = ?';
        updateData.push(assigned_doctor_id);
      }
    } else if (status === 'Completed') {
      updateQuery += ', completion_time = NOW()';
    }

    updateQuery += ' WHERE queue_id = ?';
    updateData.push(queue_id);

    await query(updateQuery, updateData);

    logger.info(`Queue status updated: ${queue_id} -> ${status}`);

    res.json({ message: 'Queue status updated successfully' });
  } catch (error) {
    logger.error('Queue update error', error);
    res.status(500).json({ error: 'Failed to update queue', details: error.message });
  }
});

// ============================================================================
// 6. FEEDBACK & QUALITY ENDPOINTS
// ============================================================================

/**
 * @route POST /api/feedback
 * @desc Submit assessment feedback
 * @access Authenticated (Doctor)
 */
app.post('/api/feedback', authenticate, authorize('Doctor'), async (req, res) => {
  try {
    const {
      assessment_id,
      patient_id,
      final_diagnosis,
      final_condition_id,
      actual_priority,
      triage_accuracy,
      feedback_comments,
      patient_satisfaction_score
    } = req.body;

    const result = await query(
      `INSERT INTO assessment_feedback (
        assessment_id, patient_id, final_diagnosis, final_condition_id,
        actual_priority, triage_accuracy, feedback_comments,
        patient_satisfaction_score, clinician_registration_number
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        assessment_id, patient_id, final_diagnosis, final_condition_id,
        actual_priority, triage_accuracy, feedback_comments,
        patient_satisfaction_score, req.user.registration_number || 'TBD'
      ]
    );

    logger.info(`Feedback submitted: Assessment ${assessment_id}`);

    res.status(201).json({
      message: 'Feedback recorded successfully',
      feedback_id: result.insertId
    });
  } catch (error) {
    logger.error('Feedback submission error', error);
    res.status(500).json({ error: 'Failed to submit feedback', details: error.message });
  }
});

/**
 * @route GET /api/quality-metrics/:facility_id/:date
 * @desc Get quality metrics for a facility on a date
 * @access Authenticated (Admin, Facility Manager)
 */
app.get('/api/quality-metrics/:facility_id/:date', authenticate, async (req, res) => {
  try {
    const { facility_id, date } = req.params;

    const metrics = await query(
      `SELECT * FROM quality_metrics 
       WHERE facility_id = ? AND date = ? LIMIT 1`,
      [facility_id, date]
    );

    if (metrics.length === 0) {
      return res.status(404).json({ error: 'No metrics found for this date' });
    }

    res.json(metrics[0]);
  } catch (error) {
    logger.error('Metrics retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve metrics', details: error.message });
  }
});

// ============================================================================
// 7. EMERGENCY ALERT ENDPOINTS
// ============================================================================

/**
 * @route POST /api/emergency-alerts
 * @desc Create emergency alert
 * @access Authenticated
 */
async function createEmergencyAlert(patient_id, assessment_id) {
  try {
    const result = await query(
      `INSERT INTO emergency_alerts (
        patient_id, assessment_id, alert_type, alert_message, triggered_at, response_status
      ) VALUES (?, ?, ?, ?, NOW(), 'Pending')`,
      [
        patient_id,
        assessment_id,
        'P1 Priority',
        'CRITICAL: P1 Priority alert triggered. Immediate intervention required.'
      ]
    );

    logger.info(`Emergency alert created: Assessment ${assessment_id}`);

    // Notify all on-duty staff
    const staff = await query(
      `SELECT DISTINCT s.staff_id, s.first_name 
       FROM healthcare_staff s
       JOIN staff_on_duty sod ON s.staff_id = sod.staff_id
       WHERE sod.current_status = 'On Duty' AND DATE(sod.date) = CURDATE()`
    );

    for (const member of staff) {
      await query(
        `INSERT INTO notifications (
          recipient_type, recipient_id, notification_type, title, message, priority_level, delivery_channel
        ) VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [
          'Staff',
          member.staff_id,
          'Emergency',
          '🚨 CRITICAL ALERT',
          `P1 Priority case requires immediate attention. Patient ID: ${patient_id}`,
          'Critical',
          'Push'
        ]
      );
    }

    return result.insertId;
  } catch (error) {
    logger.error('Emergency alert creation error', error);
    throw error;
  }
}

/**
 * @route GET /api/emergency-alerts
 * @desc Get pending emergency alerts
 * @access Authenticated (Doctor, Admin)
 */
app.get('/api/emergency-alerts', authenticate, authorize('Doctor', 'Admin'), async (req, res) => {
  try {
    const alerts = await query(
      `SELECT ea.*, p.first_name, p.last_name, p.uhid
       FROM emergency_alerts ea
       JOIN patients p ON ea.patient_id = p.patient_id
       WHERE ea.response_status = 'Pending'
       ORDER BY ea.triggered_at DESC`
    );

    res.json({
      count: alerts.length,
      alerts
    });
  } catch (error) {
    logger.error('Emergency alerts retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve alerts', details: error.message });
  }
});

/**
 * @route PUT /api/emergency-alerts/:alert_id/acknowledge
 * @desc Acknowledge emergency alert
 * @access Authenticated (Doctor, Nurse)
 */
app.put('/api/emergency-alerts/:alert_id/acknowledge', authenticate, async (req, res) => {
  try {
    const { alert_id } = req.params;

    await query(
      'UPDATE emergency_alerts SET response_status = "Responded", acknowledged_by = ?, acknowledged_at = NOW() WHERE alert_id = ?',
      [req.user.staff_id, alert_id]
    );

    logger.info(`Emergency alert acknowledged: ${alert_id}`);

    res.json({ message: 'Alert acknowledged successfully' });
  } catch (error) {
    logger.error('Alert acknowledgement error', error);
    res.status(500).json({ error: 'Failed to acknowledge alert', details: error.message });
  }
});

// ============================================================================
// 8. TRIAGE CALCULATION LOGIC
// ============================================================================

function parseSymptomText(message) {
  const lower = (message || '').toLowerCase();
  
  // Advanced symptom dictionary with severity levels
  const symptomMap = {
    'chest pain': { severity: 'critical', category: 'cardiovascular' },
    'shortness of breath': { severity: 'critical', category: 'respiratory' },
    'difficulty breathing': { severity: 'critical', category: 'respiratory' },
    'severe headache': { severity: 'critical', category: 'neurological' },
    'headache': { severity: 'moderate', category: 'neurological' },
    'unconscious': { severity: 'critical', category: 'neurological' },
    'loss of consciousness': { severity: 'critical', category: 'neurological' },
    'seizure': { severity: 'critical', category: 'neurological' },
    'stroke symptoms': { severity: 'critical', category: 'neurological' },
    'heavy bleeding': { severity: 'critical', category: 'traumatic' },
    'severe bleeding': { severity: 'critical', category: 'traumatic' },
    'bleeding': { severity: 'moderate', category: 'traumatic' },
    'high fever': { severity: 'moderate', category: 'infectious' },
    'severe fever': { severity: 'critical', category: 'infectious' },
    'fever': { severity: 'mild', category: 'infectious' },
    'cough': { severity: 'mild', category: 'respiratory' },
    'persistent cough': { severity: 'moderate', category: 'respiratory' },
    'severe cough': { severity: 'moderate', category: 'respiratory' },
    'cold': { severity: 'mild', category: 'infectious' },
    'abdominal pain': { severity: 'moderate', category: 'gastrointestinal' },
    'severe abdominal pain': { severity: 'critical', category: 'gastrointestinal' },
    'dizziness': { severity: 'mild', category: 'neurological' },
    'severe dizziness': { severity: 'moderate', category: 'neurological' },
    'nausea': { severity: 'mild', category: 'gastrointestinal' },
    'vomiting': { severity: 'moderate', category: 'gastrointestinal' },
    'severe vomiting': { severity: 'moderate', category: 'gastrointestinal' },
    'diarrhea': { severity: 'mild', category: 'gastrointestinal' },
    'severe diarrhea': { severity: 'moderate', category: 'gastrointestinal' },
    'back pain': { severity: 'mild', category: 'musculoskeletal' },
    'severe back pain': { severity: 'moderate', category: 'musculoskeletal' },
    'joint pain': { severity: 'mild', category: 'musculoskeletal' },
    'rash': { severity: 'mild', category: 'dermatological' },
    'severe rash': { severity: 'moderate', category: 'dermatological' },
    'allergic reaction': { severity: 'moderate', category: 'allergic' },
    'severe allergic reaction': { severity: 'critical', category: 'allergic' },
    'burn': { severity: 'moderate', category: 'traumatic' },
    'severe burn': { severity: 'critical', category: 'traumatic' },
    'fracture': { severity: 'moderate', category: 'traumatic' },
    'broken bones': { severity: 'moderate', category: 'traumatic' },
    'palpitations': { severity: 'moderate', category: 'cardiovascular' },
    'irregular heartbeat': { severity: 'moderate', category: 'cardiovascular' }
  };

  const redFlagKeywords = [
    'chest pain', 'unconscious', 'loss of consciousness', 'difficulty breathing', 'shortness of breath',
    'seizure', 'stroke', 'heavy bleeding', 'severe bleeding', 'severe fever', 'severe headache',
    'severe abdominal pain', 'severe allergic reaction', 'severe burn', 'unresponsive'
  ];
  
  const comorbidityKeys = [
    'hypertension', 'high blood pressure', 'diabetes', 'cancer', 'asthma', 'copd',
    'heart disease', 'kidney disease', 'liver disease', 'thyroid', 'aids', 'hiv',
    'pregnancy', 'pregnant', 'stroke history', 'heart attack history'
  ];

  // Find matching symptoms with severity
  const foundSymptoms = [];
  const symptomsByCategory = {};
  let maxSeverity = 'mild';
  const severityRank = { critical: 4, moderate: 3, mild: 2 };

  for (const [symptomKey, symptomData] of Object.entries(symptomMap)) {
    if (lower.includes(symptomKey)) {
      foundSymptoms.push(symptomKey);
      if (!symptomsByCategory[symptomData.category]) {
        symptomsByCategory[symptomData.category] = [];
      }
      symptomsByCategory[symptomData.category].push({
        name: symptomKey,
        severity: symptomData.severity
      });
      
      if (severityRank[symptomData.severity] > severityRank[maxSeverity]) {
        maxSeverity = symptomData.severity;
      }
    }
  }

  const red_flags = redFlagKeywords.filter(k => lower.includes(k));
  const comorbidities = comorbidityKeys.filter(k => lower.includes(k));
  const symptom_names = foundSymptoms.length ? foundSymptoms : [message];

  return {
    symptom_ids: [],
    symptom_names,
    summary: message,
    red_flags,
    comorbidities,
    symptomsByCategory,
    maxSeverity,
    symptomCount: foundSymptoms.length
  };
}

async function performTriage(symptomIds, redFlags, age, comorbidities, parsedSymptoms = {}) {
  try {
    let priorityScore = 0;
    let confidence = 0.65;
    const triageFactors = {};

    // FACTOR 1: Red Flags (Critical)
    if (redFlags && redFlags.length > 0) {
      const redFlagWeight = redFlags.length * 3; // Each red flag = 3 points
      priorityScore += redFlagWeight;
      confidence += 0.15;
      triageFactors.redFlagImpact = redFlagWeight;
    }

    // FACTOR 2: Maximum Symptom Severity
    if (parsedSymptoms.maxSeverity) {
      const severityWeights = { critical: 4, moderate: 2, mild: 0.5 };
      priorityScore += severityWeights[parsedSymptoms.maxSeverity] || 1;
      confidence += (parsedSymptoms.maxSeverity === 'critical' ? 0.15 : 0.05);
      triageFactors.symptomSeverity = parsedSymptoms.maxSeverity;
    }

    // FACTOR 3: Multiple symptoms in same critical category
    if (parsedSymptoms.symptomsByCategory) {
      const categoryCounts = Object.fromEntries(
        Object.entries(parsedSymptoms.symptomsByCategory).map(([cat, syms]) => [
          cat,
          syms.length
        ])
      );
      
      for (const [category, count] of Object.entries(categoryCounts)) {
        if (count > 1 && ['critical', 'moderate'].some(sev => 
          parsedSymptoms.symptomsByCategory[category].some(s => s.severity === sev))) {
          priorityScore += count * 1.5;
          confidence += 0.05;
        }
      }
      triageFactors.multipleSymptomsPerCategory = categoryCounts;
    }

    // FACTOR 4: Total symptom count
    if (parsedSymptoms.symptomCount) {
      if (parsedSymptoms.symptomCount >= 5) priorityScore += 2;
      else if (parsedSymptoms.symptomCount >= 3) priorityScore += 1;
      triageFactors.totalSymptomCount = parsedSymptoms.symptomCount;
    }

    // FACTOR 5: Database symptom scoring (legacy)
    if (symptomIds && symptomIds.length > 0) {
      const symptoms = await query(
        `SELECT priority_mapping FROM symptom_master WHERE symptom_id IN (${symptomIds.join(',')}) AND is_active = TRUE`
      );
      for (const symptom of symptoms) {
        const priorityMap = { P1: 5, P2: 4, P3: 3, P4: 2, P5: 1 };
        priorityScore += (priorityMap[symptom.priority_mapping] || 2) * 0.5; // Reduced weight due to new parsing
      }
    }

    // FACTOR 6: Age Risk Stratification
    if (age) {
      if (age < 2) {
        priorityScore += 2;
        confidence += 0.1;
        triageFactors.ageRisk = 'Neonate/Infant - HIGH RISK';
      } else if (age > 2 && age < 5) {
        priorityScore += 1.5;
        confidence += 0.08;
        triageFactors.ageRisk = 'Toddler - ELEVATED RISK';
      } else if (age >= 75) {
        priorityScore += 1.5;
        confidence += 0.1;
        triageFactors.ageRisk = 'Elderly (75+) - ELEVATED RISK';
      } else if (age >= 65) {
        priorityScore += 0.5;
        confidence += 0.05;
        triageFactors.ageRisk = 'Senior (65+) - MODERATE RISK';
      }
    }

    // FACTOR 7: Comorbidities
    if (comorbidities && comorbidities.length > 0) {
      const criticalComorbidities = ['cancer', 'hiv', 'aids', 'heart disease', 'kidney disease'];
      const moderateComorbidities = ['diabetes', 'asthma', 'copd', 'thyroid'];
      
      const criticalCount = comorbidities.filter(c => criticalComorbidities.includes(c)).length;
      const moderateCount = comorbidities.filter(c => moderateComorbidities.includes(c)).length;
      
      priorityScore += (criticalCount * 2) + (moderateCount * 1);
      confidence += (criticalCount * 0.08) + (moderateCount * 0.05);
      triageFactors.comorbidityImpact = `Critical: ${criticalCount}, Moderate: ${moderateCount}`;
    }

    // Normalize priority score (max 30)
    priorityScore = Math.min(priorityScore, 30);

    // DETERMINE PRIORITY LEVEL (ESI-5 triage protocol)
    let priority = 'P5';
    if (priorityScore >= 18) priority = 'P1'; // Resuscitation/Immediate threat to life
    else if (priorityScore >= 14) priority = 'P2'; // Emergent
    else if (priorityScore >= 9) priority = 'P3'; // Urgent
    else if (priorityScore >= 4) priority = 'P4'; // Less Urgent
    // else P5: Non-Urgent

    // CONFIDENCE CALIBRATION
    confidence = Math.min(Math.max(confidence, 0.5), 0.99);
    
    // Reduce confidence if very few symptoms reported
    if ((!parsedSymptoms.symptomCount || parsedSymptoms.symptomCount < 2) && (!redFlags || redFlags.length === 0)) {
      confidence *= 0.8;
    }

    // Get recommended actions based on priority and symptoms
    const actions = getRecommendedActions(priority, redFlags, comorbidities, parsedSymptoms);

    return {
      priority,
      confidence: Math.round(confidence * 100) / 100, // Round to 2 decimals
      actions,
      priorityScore,
      triageFactors
    };
  } catch (error) {
    logger.error('Triage calculation error', error);
    return { priority: 'P3', confidence: 0.5, actions: [], triageFactors: { error: error.message } };
  }
}

// Helper function to generate recommended actions
function getRecommendedActions(priority, redFlags, comorbidities, parsedSymptoms) {
  const actions = [];
  
  if (priority === 'P1') {
    actions.push('🚨 IMMEDIATE ASSESSMENT REQUIRED');
    actions.push('Activate emergency protocol');
    actions.push('Call emergency services (Ambulance)');
    if (redFlags && redFlags.includes('chest pain')) actions.push('Perform ECG immediately');
    if (redFlags && redFlags.includes('difficulty breathing')) actions.push('Provide oxygen support');
    if (redFlags && redFlags.includes('unconscious')) actions.push('Position recovery, maintain airway');
  } else if (priority === 'P2') {
    actions.push('⚠️  HIGH PRIORITY ASSESSMENT');
    actions.push('See healthcare provider within 10-15 minutes');
    actions.push('Monitor vital signs closely');
    if (comorbidities && comorbidities.length > 0) actions.push('Review medical history and medications');
  } else if (priority === 'P3') {
    actions.push('URGENT - See provider within 30-60 minutes');
    actions.push('Standard assessment and vitals');
    if (parsedSymptoms.symptomsByCategory?.['gastrointestinal']) actions.push('Consider fasting for potential imaging');
  } else if (priority === 'P4') {
    actions.push('See provider within 1-2 hours');
    actions.push('Standard triage assessment');
  } else {
    actions.push('Non-urgent: Can schedule appointment');
    actions.push('Self-care advice: rest, fluids, over-the-counter remedies as needed');
  }
  
  // Add drug interaction warning if needed
  if (comorbidities && comorbidities.includes('pregnancy')) {
    actions.push('⚠️  Patient is pregnant - verify medication safety');
  }
  
  return actions;
}

// ============================================================================
// 9. REPORTS ENDPOINTS
// ============================================================================

/**
 * @route GET /api/reports/daily/:facility_id/:date
 * @desc Get daily report for facility
 * @access Authenticated (Admin, Facility Manager)
 */
app.get('/api/reports/daily/:facility_id/:date', authenticate, async (req, res) => {
  try {
    const { facility_id, date } = req.params;

    const report = await query(
      `SELECT 
        COUNT(DISTINCT a.assessment_id) as total_assessments,
        SUM(IF(a.assigned_priority = 'P1', 1, 0)) as p1_count,
        SUM(IF(a.assigned_priority = 'P2', 1, 0)) as p2_count,
        SUM(IF(a.assigned_priority = 'P3', 1, 0)) as p3_count,
        SUM(IF(a.assigned_priority = 'P4', 1, 0)) as p4_count,
        SUM(IF(a.assigned_priority = 'P5', 1, 0)) as p5_count,
        AVG(qm.wait_time_minutes) as avg_wait_time,
        AVG(f.patient_satisfaction_score) as avg_satisfaction
       FROM triage_assessments a
       LEFT JOIN queue_management qm ON a.assessment_id = qm.assessment_id
       LEFT JOIN assessment_feedback f ON a.assessment_id = f.assessment_id
       WHERE DATE(a.encounter_date) = ? 
       AND (SELECT facility_id FROM queue_management WHERE assessment_id = a.assessment_id LIMIT 1) = ?`,
      [date, facility_id]
    );

    res.json(report[0] || {});
  } catch (error) {
    logger.error('Report generation error', error);
    res.status(500).json({ error: 'Failed to generate report', details: error.message });
  }
});

// ============================================================================
// 10. MASTER DATA ENDPOINTS
// ============================================================================

/**
 * @route GET /api/master/symptoms
 * @desc Get all symptoms
 * @access Public (cached)
 */
app.get('/api/master/symptoms', async (req, res) => {
  try {
    const symptoms = await query(
      'SELECT symptom_id, symptom_name, category, severity_level, priority_mapping FROM symptom_master WHERE is_active = TRUE'
    );

    res.json({
      count: symptoms.length,
      symptoms
    });
  } catch (error) {
    logger.error('Symptoms retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve symptoms', details: error.message });
  }
});

/**
 * @route GET /api/master/conditions
 * @desc Get all medical conditions
 * @access Public (cached)
 */
app.get('/api/master/conditions', async (req, res) => {
  try {
    const conditions = await query(
      'SELECT condition_id, condition_name, icd10_code, severity_level, default_priority FROM medical_conditions LIMIT 100'
    );

    res.json({
      count: conditions.length,
      conditions
    });
  } catch (error) {
    logger.error('Conditions retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve conditions', details: error.message });
  }
});

/**
 * @route GET /api/master/facilities
 * @desc Get healthcare facilities
 * @access Public
 */
app.get('/api/master/facilities', async (req, res) => {
  try {
    const { city, type } = req.query;
    let sql = 'SELECT * FROM healthcare_facilities WHERE is_active = TRUE';
    const params = [];

    if (city) {
      sql += ' AND city LIKE ?';
      params.push(`%${city}%`);
    }
    if (type) {
      sql += ' AND facility_type = ?';
      params.push(type);
    }

    sql += ' LIMIT 50';

    const facilities = await query(sql, params);

    res.json({
      count: facilities.length,
      facilities
    });
  } catch (error) {
    logger.error('Facilities retrieval error', error);
    res.status(500).json({ error: 'Failed to retrieve facilities', details: error.message });
  }
});

// ============================================================================
// ERROR HANDLING & SERVER STARTUP
// ============================================================================

// 404 Handler
app.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' });
});

// Global Error Handler
app.use((err, req, res, next) => {
  logger.error('Unhandled error', err);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? err.message : 'An error occurred'
  });
});

// Server Startup
const server = app.listen(PORT, () => {
  logger.info(`Server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV || 'development'}`);
});

// Graceful Shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received. Shutting down gracefully...');
  server.close(async () => {
    await pool.end();
    logger.info('Database pool closed. Server shut down.');
    process.exit(0);
  });
});

module.exports = app;

// ============================================================================
// END OF FILE
// ============================================================================
