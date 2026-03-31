# SEHAT मित्र - Complete Implementation & Deployment Guide

---

## TABLE OF CONTENTS
1. [Environment Setup](#environment-setup)
2. [Database Installation](#database-installation)
3. [Backend API Setup](#backend-api-setup)
4. [Frontend Integration](#frontend-integration)
5. [API Documentation](#api-documentation)
6. [Deployment Guide](#deployment-guide)
7. [Monitoring & Maintenance](#monitoring--maintenance)

---

## ENVIRONMENT SETUP

### Prerequisites
- **OS**: Ubuntu 20.04+ / Windows 10+ / macOS 10.15+
- **Node.js**: v16+ (LTS recommended)
- **MySQL**: v8.0+
- **Git**: v2.25+
- **Docker** (optional but recommended)

### System Requirements
```
- RAM: 4GB minimum (8GB recommended for production)
- CPU: 2 cores minimum (4 cores for production)
- Storage: 20GB for database + backups
- Bandwidth: 10Mbps recommended
```

### Install Node.js
```bash
# Ubuntu/Debian
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt-get install -y nodejs

# macOS
brew install node

# Windows
# Download from https://nodejs.org/
```

### Install MySQL
```bash
# Ubuntu/Debian
sudo apt-get install -y mysql-server

# macOS
brew install mysql

# Windows
# Download MySQL Community Server from https://dev.mysql.com/

# Start MySQL service
sudo systemctl start mysql  # Linux
brew services start mysql   # macOS
```

### Create Environment Configuration
```bash
# Create .env file
cat > .env << 'EOF'
# Server Configuration
PORT=5000
NODE_ENV=development
JWT_SECRET=your-secret-key-change-in-production-12345
FRONTEND_URL=http://localhost:3000

# Database Configuration
DB_HOST=localhost
DB_PORT=3306
DB_USER=sehat_user
DB_PASSWORD=SecurePassword123!
DB_NAME=sehat_healthcare_db

# Email Configuration (optional)
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASSWORD=your-app-password
SMTP_FROM=noreply@sehatmitra.in

# SMS Configuration (Twilio - optional)
TWILIO_ACCOUNT_SID=your-sid
TWILIO_AUTH_TOKEN=your-token
TWILIO_PHONE=+1234567890

# Emergency Contact
EMERGENCY_AMBULANCE=108
EMERGENCY_POLICE=100
EMERGENCY_FIRE=101

# Features
OFFLINE_MODE_ENABLED=true
P1_AUTO_ALERT_ENABLED=true
MAX_UPLOAD_SIZE=10485760

# Logging
LOG_LEVEL=info
LOG_DIR=./logs
EOF
```

---

## DATABASE INSTALLATION

### Step 1: Create Database User
```bash
# Connect to MySQL
mysql -u root -p

# Create user
CREATE USER 'sehat_user'@'localhost' IDENTIFIED BY 'SecurePassword123!';

# Grant permissions
GRANT ALL PRIVILEGES ON sehat_healthcare_db.* TO 'sehat_user'@'localhost';
FLUSH PRIVILEGES;
EXIT;
```

### Step 2: Create Database
```bash
# Create database and load schema
mysql -u sehat_user -p sehat_healthcare_db < sehat_healthcare_db_schema.sql

# Verify installation
mysql -u sehat_user -p sehat_healthcare_db -e "SHOW TABLES;"
```

### Step 3: Verify Database
```bash
# Connect to database
mysql -u sehat_user -p sehat_healthcare_db

# Check key tables
SELECT COUNT(*) as total_tables FROM information_schema.tables 
WHERE table_schema='sehat_healthcare_db';

# Verify data
SELECT * FROM triage_priorities LIMIT 1;
SELECT COUNT(*) as symptom_count FROM symptom_master;

EXIT;
```

### Step 4: Database Optimization
```sql
-- Create indexes for commonly searched fields
ALTER TABLE triage_assessments ADD INDEX idx_assessment_date (encounter_date DESC);
ALTER TABLE queue_management ADD INDEX idx_queue_priority (priority_level, status);
ALTER TABLE patients ADD INDEX idx_patient_city (city);

-- Enable query cache
SET GLOBAL query_cache_size = 268435456;
SET GLOBAL query_cache_type = 1;

-- Optimize tables
OPTIMIZE TABLE triage_assessments;
OPTIMIZE TABLE patients;
OPTIMIZE TABLE queue_management;
```

---

## BACKEND API SETUP

### Step 1: Initialize Node.js Project
```bash
# Create project directory
mkdir sehat_backend
cd sehat_backend

# Initialize Node.js project
npm init -y

# Install dependencies
npm install express mysql2 bcryptjs jsonwebtoken dotenv cors uuid \
            axios multer sharp nodemailer twilio socket.io winston redis \
            joi moment compression helmet express-rate-limit \
            express-async-errors swagger-ui-express swagger-jsdoc
```

### Step 2: Project Structure
```
sehat_backend/
├── .env                          # Environment variables
├── .gitignore
├── package.json
├── package-lock.json
├── server.js                     # Main entry point
├── config/
│   ├── database.js              # Database connection
│   └── constants.js             # App constants
├── routes/
│   ├── auth.js                  # Authentication routes
│   ├── patients.js              # Patient management
│   ├── assessments.js           # Triage assessments
│   ├── vitals.js                # Vital signs
│   ├── queue.js                 # Queue management
│   └── admin.js                 # Admin routes
├── controllers/
│   ├── authController.js
│   ├── patientController.js
│   ├── assessmentController.js
│   └── ...
├── middleware/
│   ├── authenticate.js          # JWT middleware
│   ├── authorize.js             # Role-based access
│   └── errorHandler.js
├── services/
│   ├── triageService.js         # Triage logic
│   ├── emailService.js          # Email notifications
│   └── smsService.js            # SMS notifications
├── utils/
│   ├── logger.js                # Logging
│   └── validators.js            # Input validation
├── models/
│   └── database.js              # Database queries
└── tests/
    └── api.test.js
```

### Step 3: Create Main Server File
```javascript
// server.js
require('dotenv').config();
const app = require('./app');
const logger = require('./utils/logger');

const PORT = process.env.PORT || 5000;

const server = app.listen(PORT, () => {
  logger.info(`🚀 SEHAT मित्र Server running on port ${PORT}`);
  logger.info(`Environment: ${process.env.NODE_ENV}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM signal received: closing HTTP server');
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

module.exports = server;
```

### Step 4: Create app.js
```bash
# Copy the sehat_backend_api.js content to app.js
cp sehat_backend_api.js app.js
```

### Step 5: Update package.json Scripts
```json
{
  "scripts": {
    "start": "node server.js",
    "dev": "nodemon server.js",
    "test": "jest",
    "migrate": "node scripts/migrate.js"
  }
}
```

### Step 6: Start Backend Server
```bash
# Development mode (with auto-restart)
npm install -g nodemon
npm run dev

# Production mode
npm start
```

---

## FRONTEND INTEGRATION

### Step 1: Create API Client
```javascript
// frontend/utils/api.js
const API_BASE_URL = process.env.REACT_APP_API_URL || 'http://localhost:5000/api';

class APIClient {
  constructor() {
    this.token = localStorage.getItem('token');
  }

  setToken(token) {
    this.token = token;
    localStorage.setItem('token', token);
  }

  async request(endpoint, options = {}) {
    const headers = {
      'Content-Type': 'application/json',
      ...options.headers
    };

    if (this.token) {
      headers.Authorization = `Bearer ${this.token}`;
    }

    const response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers
    });

    if (!response.ok) {
      const error = await response.json();
      throw new Error(error.error || 'API request failed');
    }

    return response.json();
  }

  // Auth endpoints
  async register(userData) {
    return this.request('/auth/register', {
      method: 'POST',
      body: JSON.stringify(userData)
    });
  }

  async login(email, password) {
    const response = await this.request('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password })
    });
    this.setToken(response.token);
    return response;
  }

  async logout() {
    this.token = null;
    localStorage.removeItem('token');
  }

  // Patient endpoints
  async createPatient(patientData) {
    return this.request('/patients', {
      method: 'POST',
      body: JSON.stringify(patientData)
    });
  }

  async getPatient(patientId) {
    return this.request(`/patients/${patientId}`);
  }

  async searchPatients(query) {
    return this.request(`/patients/search/${query}`);
  }

  // Assessment endpoints
  async createAssessment(assessmentData) {
    return this.request('/assessments', {
      method: 'POST',
      body: JSON.stringify(assessmentData)
    });
  }

  async getAssessment(assessmentId) {
    return this.request(`/assessments/${assessmentId}`);
  }

  async getPatientAssessments(patientId) {
    return this.request(`/assessments/patient/${patientId}`);
  }

  // Vitals endpoints
  async recordVitals(vitalsData) {
    return this.request('/vitals', {
      method: 'POST',
      body: JSON.stringify(vitalsData)
    });
  }

  async getVitals(assessmentId) {
    return this.request(`/vitals/${assessmentId}`);
  }

  // Queue endpoints
  async getQueue(facilityId) {
    return this.request(`/queue/${facilityId}`);
  }

  async updateQueueStatus(queueId, status) {
    return this.request(`/queue/${queueId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status })
    });
  }

  // Master data
  async getSymptoms() {
    return this.request('/master/symptoms');
  }

  async getConditions() {
    return this.request('/master/conditions');
  }

  async getFacilities(city, type) {
    let url = '/master/facilities?';
    if (city) url += `city=${city}&`;
    if (type) url += `type=${type}`;
    return this.request(url);
  }
}

export default new APIClient();
```

### Step 2: Update HTML to Use API
```javascript
// In the existing SEHAT मित्र HTML file, replace the mock functions:

// Replace sendMessage function:
async function sendMessage() {
  const input = document.getElementById('msgInput');
  const text = input.value.trim();
  if (!text) return;
  
  addMsg('user', text);
  input.value = '';

  try {
    // Call API to create assessment
    const response = await api.createAssessment({
      patient_id: currentPatientId,
      presenting_complaint: text,
      symptom_ids: [],
      age_reported: patientInfo.age,
      gender_reported: patientInfo.gender,
      onset_type: patientInfo.onsetType,
      duration_hours: patientInfo.duration,
      is_online: isOnline
    });

    const resultHTML = buildTriageHTML(
      response.priority,
      text,
      null
    );
    
    addMsg('bot', resultHTML);
    updateStats(response.priority);
  } catch (error) {
    console.error('Assessment error:', error);
    addMsg('bot', '❌ Assessment failed: ' + error.message);
  }
}

// Replace assessVitals function:
async function assessVitals() {
  const hr = guessSelections['hrGroup'];
  const breath = guessSelections['breathGroup'];
  const bp = parseFloat(document.getElementById('vBP').value);
  const temp = parseFloat(document.getElementById('vTemp').value);

  if (!hr && !breath && !bp && !temp) {
    alert('Please record at least one vital sign');
    return;
  }

  try {
    // Record vitals via API
    await api.recordVitals({
      assessment_id: currentAssessmentId,
      patient_id: currentPatientId,
      heart_rate_observation: hr,
      breathing_difficulty: breath,
      systolic_bp: bp,
      temperature_fahrenheit: temp
    });

    // Perform assessment
    const response = await api.createAssessment({
      patient_id: currentPatientId,
      presenting_complaint: 'Vitals-based assessment',
      assessment_mode: 'Vitals'
    });

    addMsg('bot', buildTriageHTML(response.priority, 'Vitals assessment', {
      hr, breath, bp, temp
    }));
    
    updateStats(response.priority);
  } catch (error) {
    console.error('Vitals assessment error:', error);
    addMsg('bot', '❌ Error: ' + error.message);
  }
}
```

### Step 3: Environment Configuration
```bash
# Create .env.local for React app
cat > .env.local << 'EOF'
REACT_APP_API_URL=http://localhost:5000/api
REACT_APP_ENVIRONMENT=development
EOF
```

---

## API DOCUMENTATION

### Authentication

#### POST /api/auth/register
Register a new user
```bash
curl -X POST http://localhost:5000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "username": "dr_sharma",
    "email": "dr.sharma@hospital.com",
    "password": "SecurePass123!",
    "first_name": "Rajesh",
    "last_name": "Sharma",
    "user_role": "Doctor"
  }'
```

**Response:**
```json
{
  "message": "User registered successfully",
  "user_id": 1,
  "email": "dr.sharma@hospital.com"
}
```

#### POST /api/auth/login
User login
```bash
curl -X POST http://localhost:5000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "dr.sharma@hospital.com",
    "password": "SecurePass123!"
  }'
```

**Response:**
```json
{
  "message": "Login successful",
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "user_id": 1,
    "email": "dr.sharma@hospital.com",
    "user_role": "Doctor",
    "first_name": "Rajesh",
    "last_name": "Sharma"
  }
}
```

### Patient Management

#### POST /api/patients
Create a new patient
```bash
curl -X POST http://localhost:5000/api/patients \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "first_name": "Raj",
    "last_name": "Kumar",
    "age": 45,
    "gender": "Male",
    "blood_group": "O+",
    "contact_number": "9876543210",
    "city": "Delhi",
    "language_preference": "hi"
  }'
```

#### GET /api/patients/:patient_id
Get patient details
```bash
curl -X GET http://localhost:5000/api/patients/1 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

#### GET /api/patients/search/:query
Search patients
```bash
curl -X GET http://localhost:5000/api/patients/search/raj \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Triage Assessment

#### POST /api/assessments
Create triage assessment
```bash
curl -X POST http://localhost:5000/api/assessments \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "patient_id": 1,
    "presenting_complaint": "Chest pain and breathlessness",
    "symptom_ids": [1, 2],
    "age_reported": 45,
    "gender_reported": "Male",
    "onset_type": "Sudden",
    "duration_hours": 2,
    "pain_severity_scale": 8,
    "red_flags": ["chest_pain", "breathing_difficulty"],
    "is_online": true
  }'
```

**Response:**
```json
{
  "message": "Assessment completed",
  "assessment_id": 1,
  "priority": "P2",
  "confidence_score": 0.92,
  "recommended_actions": [
    "Physician assessment within 15 min",
    "ECG if chest pain",
    "IV access recommended"
  ]
}
```

#### GET /api/assessments/:assessment_id
Get assessment details
```bash
curl -X GET http://localhost:5000/api/assessments/1 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

### Queue Management

#### GET /api/queue/:facility_id
Get facility queue
```bash
curl -X GET http://localhost:5000/api/queue/1 \
  -H "Authorization: Bearer YOUR_TOKEN"
```

**Response:**
```json
{
  "queue": [
    {
      "queue_id": 1,
      "patient_id": 1,
      "priority_level": "P1",
      "queue_position": 1,
      "status": "Waiting",
      "wait_time_minutes": 5,
      "first_name": "Raj",
      "last_name": "Kumar"
    }
  ],
  "statistics": {
    "total_waiting": 8,
    "in_progress": 2,
    "p1_count": 1,
    "p2_count": 3,
    "avg_wait_time": 12
  }
}
```

#### PUT /api/queue/:queue_id/status
Update queue status
```bash
curl -X PUT http://localhost:5000/api/queue/1/status \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"status": "In Progress"}'
```

### Master Data

#### GET /api/master/symptoms
```bash
curl http://localhost:5000/api/master/symptoms
```

#### GET /api/master/conditions
```bash
curl http://localhost:5000/api/master/conditions
```

#### GET /api/master/facilities
```bash
curl "http://localhost:5000/api/master/facilities?city=Delhi&type=Hospital"
```

---

## DEPLOYMENT GUIDE

### Docker Deployment

#### Create Dockerfile
```dockerfile
FROM node:16-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production

# Copy application
COPY . .

# Expose port
EXPOSE 5000

# Health check
HEALTHCHECK --interval=30s --timeout=10s --start-period=5s --retries=3 \
  CMD node -e "require('http').get('http://localhost:5000/health', (r) => {if (r.statusCode !== 200) throw new Error(r.statusCode)})"

# Start application
CMD ["npm", "start"]
```

#### Create docker-compose.yml
```yaml
version: '3.8'

services:
  mysql:
    image: mysql:8.0
    container_name: sehat-mysql
    environment:
      MYSQL_ROOT_PASSWORD: root_password
      MYSQL_DATABASE: sehat_healthcare_db
      MYSQL_USER: sehat_user
      MYSQL_PASSWORD: SecurePassword123!
    ports:
      - "3306:3306"
    volumes:
      - mysql_data:/var/lib/mysql
      - ./sehat_healthcare_db_schema.sql:/docker-entrypoint-initdb.d/schema.sql
    healthcheck:
      test: ["CMD", "mysqladmin", "ping", "-h", "localhost"]
      interval: 10s
      timeout: 5s
      retries: 5

  backend:
    build: .
    container_name: sehat-backend
    depends_on:
      mysql:
        condition: service_healthy
    environment:
      - NODE_ENV=production
      - PORT=5000
      - DB_HOST=mysql
      - DB_USER=sehat_user
      - DB_PASSWORD=SecurePassword123!
      - DB_NAME=sehat_healthcare_db
      - JWT_SECRET=your-secret-key-change-in-production
    ports:
      - "5000:5000"
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped

  nginx:
    image: nginx:alpine
    container_name: sehat-nginx
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf:ro
      - ./certs:/etc/nginx/certs:ro
    depends_on:
      - backend
    restart: unless-stopped

volumes:
  mysql_data:
```

#### Deploy with Docker
```bash
# Build and start services
docker-compose up -d

# Check logs
docker-compose logs -f backend

# Stop services
docker-compose down
```

### AWS Deployment

#### Step 1: Create EC2 Instance
```bash
# Launch EC2 instance (Ubuntu 20.04 LTS)
# Type: t3.medium
# Storage: 30GB SSD
```

#### Step 2: Connect and Setup
```bash
ssh -i key.pem ubuntu@your-instance-ip

# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js
curl -fsSL https://deb.nodesource.com/setup_16.x | sudo -E bash -
sudo apt-get install -y nodejs

# Install MySQL
sudo apt-get install -y mysql-server

# Clone repository
git clone https://github.com/your-repo/sehat-backend.git
cd sehat-backend
```

#### Step 3: Setup Application
```bash
# Install dependencies
npm install

# Setup environment
cp .env.example .env
# Edit .env with production values

# Create database
mysql -u root -p < sehat_healthcare_db_schema.sql

# Start application with PM2
npm install -g pm2
pm2 start server.js --name sehat-backend
pm2 startup
pm2 save
```

#### Step 4: Setup Nginx Reverse Proxy
```bash
sudo apt-get install -y nginx

# Create Nginx config
sudo cat > /etc/nginx/sites-available/sehat << 'EOF'
upstream sehat_backend {
  server localhost:5000;
}

server {
  listen 80;
  server_name your-domain.com www.your-domain.com;

  location / {
    proxy_pass http://sehat_backend;
    proxy_http_version 1.1;
    proxy_set_header Upgrade $http_upgrade;
    proxy_set_header Connection 'upgrade';
    proxy_set_header Host $host;
    proxy_cache_bypass $http_upgrade;
  }
}
EOF

# Enable site
sudo ln -s /etc/nginx/sites-available/sehat /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

#### Step 5: SSL Certificate (Let's Encrypt)
```bash
sudo apt-get install -y certbot python3-certbot-nginx
sudo certbot --nginx -d your-domain.com -d www.your-domain.com
```

---

## MONITORING & MAINTENANCE

### Health Check Endpoint
```javascript
app.get('/api/health', async (req, res) => {
  try {
    const dbConnection = await query('SELECT 1');
    res.json({
      status: 'healthy',
      timestamp: new Date(),
      database: 'connected'
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      error: error.message
    });
  }
});
```

### Database Backup
```bash
#!/bin/bash
# backup.sh

BACKUP_DIR="/backups/sehat_db"
TIMESTAMP=$(date +"%Y%m%d_%H%M%S")
FILENAME="sehat_db_${TIMESTAMP}.sql.gz"

mkdir -p $BACKUP_DIR

mysqldump -u sehat_user -p sehat_healthcare_db | gzip > $BACKUP_DIR/$FILENAME

# Keep only last 30 days
find $BACKUP_DIR -type f -mtime +30 -delete

echo "Backup completed: $FILENAME"
```

### Monitoring with Prometheus
```yaml
# prometheus.yml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'sehat-backend'
    static_configs:
      - targets: ['localhost:5000']
    metrics_path: '/metrics'
```

### Performance Optimization
```sql
-- Analyze slow queries
SET GLOBAL slow_query_log = 'ON';
SET GLOBAL long_query_time = 2;

-- Monitor table statistics
ANALYZE TABLE triage_assessments;
ANALYZE TABLE queue_management;
ANALYZE TABLE patients;

-- Check index usage
SELECT * FROM sys.statement_analysis LIMIT 20;
```

---

## TROUBLESHOOTING

### Common Issues

**Database Connection Error**
```bash
# Check MySQL service
sudo systemctl status mysql

# Check credentials
mysql -u sehat_user -p -e "SELECT 1"

# Check network connectivity
telnet localhost 3306
```

**Port Already in Use**
```bash
# Find process using port 5000
lsof -i :5000

# Kill process
kill -9 <PID>
```

**JWT Token Expired**
- Token expires after 24 hours
- User needs to login again
- Implement refresh token mechanism for better UX

**High Memory Usage**
- Check for memory leaks in logs
- Implement connection pooling
- Optimize database queries with EXPLAIN

---

## CONCLUSION

This comprehensive guide provides:
✅ Complete database schema with 43 tables
✅ Production-ready Node.js backend API
✅ Frontend integration examples
✅ Deployment strategies (Docker, AWS, VPS)
✅ Monitoring and maintenance procedures
✅ Troubleshooting guide

**Next Steps:**
1. Set up development environment
2. Deploy database
3. Start backend server
4. Integrate with frontend
5. Run tests
6. Deploy to production

**Support:**
- GitHub Issues: https://github.com/your-repo/sehat/issues
- Documentation: https://docs.sehatmitra.in
- Email: support@sehatmitra.in

---

**Last Updated:** March 2026
**Version:** 1.0.0
**License:** MIT
