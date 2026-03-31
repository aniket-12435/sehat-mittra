-- ============================================================================
-- SEHAT मित्र - Healthcare Triage Assistant Database Schema
-- Complete Production-Ready Database
-- ============================================================================

-- ============================================================================
-- 1. CORE TRIAGE & ASSESSMENT TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS triage_priorities (
    priority_id INT PRIMARY KEY AUTO_INCREMENT,
    priority_code VARCHAR(10) UNIQUE NOT NULL COMMENT 'P1, P2, P3, P4, P5',
    priority_name VARCHAR(100) NOT NULL,
    icon VARCHAR(5),
    color_code VARCHAR(20),
    time_to_treat_minutes INT,
    description TEXT,
    action_template JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_priority_code (priority_code)
);

CREATE TABLE IF NOT EXISTS symptom_master (
    symptom_id INT PRIMARY KEY AUTO_INCREMENT,
    symptom_name VARCHAR(200) NOT NULL UNIQUE,
    symptom_code VARCHAR(50),
    category VARCHAR(50),
    severity_level INT,
    keywords JSON,
    priority_mapping VARCHAR(10),
    description TEXT,
    requires_followup BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_symptom_name (symptom_name),
    INDEX idx_priority_mapping (priority_mapping),
    INDEX idx_category (category)
);

CREATE TABLE IF NOT EXISTS medical_conditions (
    condition_id INT PRIMARY KEY AUTO_INCREMENT,
    condition_name VARCHAR(200) NOT NULL UNIQUE,
    icd10_code VARCHAR(20),
    severity_level INT,
    associated_symptoms JSON,
    default_priority VARCHAR(10),
    risk_factors JSON,
    comorbidities JSON,
    treatment_recommendations TEXT,
    is_life_threatening BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_condition_name (condition_name),
    INDEX idx_icd10_code (icd10_code),
    INDEX idx_severity (severity_level)
);

CREATE TABLE IF NOT EXISTS triage_rules (
    rule_id INT PRIMARY KEY AUTO_INCREMENT,
    rule_name VARCHAR(200) NOT NULL,
    condition_check JSON COMMENT 'Conditions to match',
    resulting_priority VARCHAR(10),
    severity_boost INT DEFAULT 0,
    apply_for_age_range JSON COMMENT 'Min/Max age',
    rule_order INT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_priority (resulting_priority),
    INDEX idx_rule_order (rule_order)
);

-- ============================================================================
-- 2. PATIENT & ASSESSMENT TABLES
-- ============================================================================

CREATE TABLE IF NOT EXISTS patients (
    patient_id INT PRIMARY KEY AUTO_INCREMENT,
    uhid VARCHAR(50) UNIQUE COMMENT 'Unique Health ID',
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    age INT,
    gender ENUM('Male', 'Female', 'Other', 'Not Specified'),
    date_of_birth DATE,
    blood_group VARCHAR(5),
    contact_number VARCHAR(20),
    email VARCHAR(100),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    nationality VARCHAR(100),
    language_preference VARCHAR(50),
    emergency_contact_name VARCHAR(100),
    emergency_contact_number VARCHAR(20),
    emergency_contact_relation VARCHAR(50),
    is_pregnant BOOLEAN DEFAULT FALSE,
    is_disabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    INDEX idx_uhid (uhid),
    INDEX idx_age (age),
    INDEX idx_city (city),
    FULLTEXT idx_search (first_name, last_name)
);

CREATE TABLE IF NOT EXISTS patient_medical_history (
    history_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    condition_id INT,
    condition_name VARCHAR(200),
    onset_year INT,
    status ENUM('Active', 'Resolved', 'Managed', 'Unknown'),
    medication_details TEXT,
    diagnosis_date DATE,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
    FOREIGN KEY (condition_id) REFERENCES medical_conditions(condition_id),
    INDEX idx_patient (patient_id),
    INDEX idx_status (status)
);

CREATE TABLE IF NOT EXISTS patient_allergies (
    allergy_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    allergen_name VARCHAR(200),
    allergen_type ENUM('Medicine', 'Food', 'Environmental', 'Other'),
    severity ENUM('Mild', 'Moderate', 'Severe', 'Unknown'),
    reaction_description TEXT,
    onset_date DATE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
    INDEX idx_patient (patient_id),
    INDEX idx_severity (severity)
);

CREATE TABLE IF NOT EXISTS patient_medications (
    medication_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT NOT NULL,
    drug_name VARCHAR(200),
    dosage VARCHAR(100),
    frequency VARCHAR(50),
    indication VARCHAR(200),
    start_date DATE,
    end_date DATE,
    is_current BOOLEAN DEFAULT TRUE,
    prescribed_by_doctor VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id) ON DELETE CASCADE,
    INDEX idx_patient (patient_id),
    INDEX idx_current (is_current)
);

CREATE TABLE IF NOT EXISTS triage_assessments (
    assessment_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    encounter_date DATETIME,
    presenting_complaint TEXT,
    symptom_summary VARCHAR(500),
    age_reported INT,
    gender_reported VARCHAR(20),
    onset_type ENUM('Sudden', 'Gradual', 'Recurrent', 'Unknown'),
    duration_hours INT,
    pain_severity_scale INT COMMENT '1-10 scale',
    red_flags_detected JSON,
    comorbidity_factors JSON,
    assigned_priority VARCHAR(10),
    confidence_score DECIMAL(5,2),
    assessment_mode ENUM('Chat', 'Vitals', 'Manual', 'Hybrid'),
    is_online BOOLEAN COMMENT 'Online or Offline mode',
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    INDEX idx_priority (assigned_priority),
    INDEX idx_encounter_date (encounter_date),
    INDEX idx_confidence (confidence_score)
);

CREATE TABLE IF NOT EXISTS assessment_symptoms (
    symptom_detail_id INT PRIMARY KEY AUTO_INCREMENT,
    assessment_id INT NOT NULL,
    symptom_id INT,
    symptom_name VARCHAR(200),
    reported_severity INT,
    duration_hours INT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id) ON DELETE CASCADE,
    FOREIGN KEY (symptom_id) REFERENCES symptom_master(symptom_id),
    INDEX idx_assessment (assessment_id)
);

-- ============================================================================
-- 3. VITAL SIGNS & MEASUREMENTS
-- ============================================================================

CREATE TABLE IF NOT EXISTS vital_signs (
    vital_id INT PRIMARY KEY AUTO_INCREMENT,
    assessment_id INT,
    patient_id INT,
    heart_rate INT COMMENT 'bpm',
    heart_rate_observation VARCHAR(50) COMMENT 'High/Normal/Low',
    systolic_bp INT COMMENT 'mmHg',
    diastolic_bp INT COMMENT 'mmHg',
    temperature_fahrenheit DECIMAL(5,2),
    temperature_celsius DECIMAL(5,2),
    respiratory_rate INT COMMENT 'breaths per minute',
    breathing_difficulty VARCHAR(50) COMMENT 'Severe/Moderate/Mild/None',
    oxygen_saturation DECIMAL(5,2) COMMENT '% SpO2',
    blood_glucose INT COMMENT 'mg/dL',
    consciousness_level VARCHAR(50) COMMENT 'Alert/Drowsy/Unconscious',
    pupil_response VARCHAR(50),
    notes TEXT,
    measured_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    INDEX idx_assessment (assessment_id),
    INDEX idx_patient (patient_id)
);

CREATE TABLE IF NOT EXISTS vital_sign_norms (
    norm_id INT PRIMARY KEY AUTO_INCREMENT,
    age_group VARCHAR(50),
    min_age INT,
    max_age INT,
    gender VARCHAR(20),
    normal_hr_min INT,
    normal_hr_max INT,
    normal_bp_systolic VARCHAR(20),
    normal_bp_diastolic VARCHAR(20),
    normal_temp_min DECIMAL(5,2),
    normal_temp_max DECIMAL(5,2),
    normal_rr_min INT,
    normal_rr_max INT,
    normal_spo2_min DECIMAL(5,2),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_age_group (age_group)
);

-- ============================================================================
-- 4. QUEUE & WORKFLOW MANAGEMENT
-- ============================================================================

CREATE TABLE IF NOT EXISTS queue_management (
    queue_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_id INT,
    assessment_id INT,
    patient_id INT,
    priority_level VARCHAR(10),
    queue_position INT,
    status ENUM('Waiting', 'In Progress', 'Completed', 'Transferred', 'Left'),
    wait_time_minutes INT,
    entry_time DATETIME,
    treatment_start_time DATETIME,
    completion_time DATETIME,
    assigned_doctor_id INT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    INDEX idx_priority (priority_level),
    INDEX idx_status (status),
    INDEX idx_entry_time (entry_time)
);

CREATE TABLE IF NOT EXISTS queue_statistics (
    stat_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_id INT,
    date DATE,
    total_patients INT,
    priority_p1_count INT,
    priority_p2_count INT,
    priority_p3_count INT,
    priority_p4_count INT,
    priority_p5_count INT,
    average_wait_time INT,
    max_wait_time INT,
    total_waiting_now INT,
    peak_hour VARCHAR(10),
    busiest_priority VARCHAR(10),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_date (date),
    INDEX idx_facility (facility_id)
);

-- ============================================================================
-- 5. HEALTHCARE FACILITY & STAFF
-- ============================================================================

CREATE TABLE IF NOT EXISTS healthcare_facilities (
    facility_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_name VARCHAR(200) NOT NULL,
    facility_type ENUM('Hospital', 'Clinic', 'Diagnostic Center', 'Pharmacy', 'Ambulance', 'Health Post'),
    license_number VARCHAR(100),
    registration_number VARCHAR(100),
    address TEXT,
    city VARCHAR(100),
    state VARCHAR(100),
    pincode VARCHAR(10),
    contact_number VARCHAR(20),
    email VARCHAR(100),
    latitude DECIMAL(10,8),
    longitude DECIMAL(11,8),
    established_year INT,
    total_beds INT,
    icu_beds INT,
    emergency_beds INT,
    ambulance_count INT,
    has_24hr_operation BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_city (city),
    INDEX idx_facility_type (facility_type)
);

CREATE TABLE IF NOT EXISTS healthcare_staff (
    staff_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_id INT,
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    staff_role ENUM('Doctor', 'Nurse', 'Triage Officer', 'Paramedic', 'Administrator', 'Others'),
    designation VARCHAR(100),
    specialization VARCHAR(100),
    registration_number VARCHAR(100),
    medical_license_number VARCHAR(100),
    contact_number VARCHAR(20),
    email VARCHAR(100),
    shift_timing VARCHAR(50),
    is_available BOOLEAN DEFAULT TRUE,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (facility_id) REFERENCES healthcare_facilities(facility_id),
    INDEX idx_staff_role (staff_role),
    INDEX idx_facility (facility_id)
);

CREATE TABLE IF NOT EXISTS staff_on_duty (
    duty_id INT PRIMARY KEY AUTO_INCREMENT,
    staff_id INT,
    facility_id INT,
    date DATE,
    shift_start_time TIME,
    shift_end_time TIME,
    current_status ENUM('On Duty', 'On Break', 'Off Duty'),
    patients_handled INT DEFAULT 0,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (staff_id) REFERENCES healthcare_staff(staff_id),
    FOREIGN KEY (facility_id) REFERENCES healthcare_facilities(facility_id),
    INDEX idx_date (date),
    INDEX idx_facility (facility_id)
);

-- ============================================================================
-- 6. ASSESSMENT ACTIONS & RECOMMENDATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS assessment_actions (
    action_id INT PRIMARY KEY AUTO_INCREMENT,
    assessment_id INT NOT NULL,
    action_type ENUM('Call Code Blue', 'IV Access', 'Physician Consultation', 'ECG', 'Blood Test', 'Imaging', 'Monitoring', 'Medication', 'Admission', 'Referral', 'Discharge', 'Other'),
    action_description TEXT,
    urgency VARCHAR(50),
    status ENUM('Pending', 'In Progress', 'Completed', 'Cancelled'),
    assigned_to INT,
    due_at DATETIME,
    completed_at DATETIME,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id) ON DELETE CASCADE,
    FOREIGN KEY (assigned_to) REFERENCES healthcare_staff(staff_id),
    INDEX idx_assessment (assessment_id),
    INDEX idx_status (status)
);

CREATE TABLE IF NOT EXISTS treatment_recommendations (
    recommendation_id INT PRIMARY KEY AUTO_INCREMENT,
    condition_id INT,
    priority_level VARCHAR(10),
    recommended_department VARCHAR(100),
    treatment_protocol TEXT,
    investigation_required JSON,
    medications_suggested JSON,
    monitoring_requirements TEXT,
    referral_criteria TEXT,
    admission_required BOOLEAN,
    estimated_stay_days INT,
    follow_up_days INT,
    is_protocol_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (condition_id) REFERENCES medical_conditions(condition_id),
    INDEX idx_priority (priority_level)
);

-- ============================================================================
-- 7. COMMUNICATION & NOTIFICATIONS
-- ============================================================================

CREATE TABLE IF NOT EXISTS notifications (
    notification_id INT PRIMARY KEY AUTO_INCREMENT,
    recipient_type ENUM('Patient', 'Staff', 'Doctor', 'Admin', 'Facility'),
    recipient_id INT,
    notification_type ENUM('Assessment Complete', 'Priority Update', 'Appointment', 'Reminder', 'Alert', 'System', 'Emergency'),
    title VARCHAR(200),
    message TEXT,
    priority_level ENUM('Low', 'Medium', 'High', 'Critical'),
    is_read BOOLEAN DEFAULT FALSE,
    read_at TIMESTAMP,
    delivery_channel ENUM('In-App', 'SMS', 'Email', 'WhatsApp', 'Push'),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_recipient (recipient_id),
    INDEX idx_type (notification_type),
    INDEX idx_is_read (is_read)
);

CREATE TABLE IF NOT EXISTS emergency_alerts (
    alert_id INT PRIMARY KEY AUTO_INCREMENT,
    patient_id INT,
    assessment_id INT,
    alert_type ENUM('P1 Priority', 'Cardiac Arrest', 'Anaphylaxis', 'Stroke', 'Severe Trauma', 'Other Critical'),
    alert_message TEXT,
    triggered_at DATETIME,
    acknowledged_by INT,
    acknowledged_at DATETIME,
    response_status ENUM('Pending', 'Responded', 'Cancelled'),
    nearest_hospital_recommended INT,
    ambulance_requested BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id),
    FOREIGN KEY (acknowledged_by) REFERENCES healthcare_staff(staff_id),
    FOREIGN KEY (nearest_hospital_recommended) REFERENCES healthcare_facilities(facility_id),
    INDEX idx_alert_type (alert_type),
    INDEX idx_status (response_status)
);

-- ============================================================================
-- 8. FEEDBACK & QUALITY ASSURANCE
-- ============================================================================

CREATE TABLE IF NOT EXISTS assessment_feedback (
    feedback_id INT PRIMARY KEY AUTO_INCREMENT,
    assessment_id INT,
    patient_id INT,
    final_diagnosis VARCHAR(200),
    final_condition_id INT,
    actual_priority VARCHAR(10),
    triage_accuracy BOOLEAN,
    feedback_comments TEXT,
    patient_satisfaction_score INT COMMENT '1-5 scale',
    clinical_notes TEXT,
    clinician_name VARCHAR(100),
    clinician_registration_number VARCHAR(100),
    follow_up_required BOOLEAN,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (assessment_id) REFERENCES triage_assessments(assessment_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    FOREIGN KEY (final_condition_id) REFERENCES medical_conditions(condition_id),
    INDEX idx_assessment (assessment_id),
    INDEX idx_accuracy (triage_accuracy)
);

CREATE TABLE IF NOT EXISTS quality_metrics (
    metric_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_id INT,
    date DATE,
    total_assessments INT,
    accurate_assessments INT,
    accuracy_percentage DECIMAL(5,2),
    average_assessment_time_seconds INT,
    patient_satisfaction_avg DECIMAL(5,2),
    protocol_compliance_percentage DECIMAL(5,2),
    false_positive_p1 INT,
    false_negative_p1 INT,
    missed_diagnoses INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (facility_id) REFERENCES healthcare_facilities(facility_id),
    INDEX idx_date (date)
);

-- ============================================================================
-- 9. AUDIT & COMPLIANCE
-- ============================================================================

CREATE TABLE IF NOT EXISTS audit_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT,
    action_type VARCHAR(100),
    entity_type VARCHAR(100),
    entity_id INT,
    old_values JSON,
    new_values JSON,
    ip_address VARCHAR(50),
    user_agent TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_user (user_id),
    INDEX idx_action (action_type),
    INDEX idx_created (created_at)
);

CREATE TABLE IF NOT EXISTS system_logs (
    log_id INT PRIMARY KEY AUTO_INCREMENT,
    log_level ENUM('DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL'),
    log_message TEXT,
    error_code VARCHAR(50),
    error_trace TEXT,
    module_name VARCHAR(100),
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_level (log_level),
    INDEX idx_created (created_at)
);

CREATE TABLE IF NOT EXISTS data_privacy_logs (
    privacy_log_id INT PRIMARY KEY AUTO_INCREMENT,
    action_type ENUM('Access', 'Modification', 'Export', 'Delete', 'Anonymize'),
    patient_id INT,
    user_id INT,
    data_accessed VARCHAR(500),
    purpose VARCHAR(200),
    justification TEXT,
    compliance_check BOOLEAN,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    INDEX idx_patient (patient_id),
    INDEX idx_created (created_at)
);

-- ============================================================================
-- 10. USERS & ACCESS CONTROL
-- ============================================================================

CREATE TABLE IF NOT EXISTS users (
    user_id INT PRIMARY KEY AUTO_INCREMENT,
    username VARCHAR(100) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255),
    first_name VARCHAR(100),
    last_name VARCHAR(100),
    user_role ENUM('Admin', 'Doctor', 'Nurse', 'Triage Officer', 'Patient', 'Facility Manager'),
    facility_id INT,
    staff_id INT,
    patient_id INT,
    is_verified BOOLEAN DEFAULT FALSE,
    is_active BOOLEAN DEFAULT TRUE,
    last_login TIMESTAMP,
    password_changed_at TIMESTAMP,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    FOREIGN KEY (facility_id) REFERENCES healthcare_facilities(facility_id),
    FOREIGN KEY (staff_id) REFERENCES healthcare_staff(staff_id),
    FOREIGN KEY (patient_id) REFERENCES patients(patient_id),
    INDEX idx_username (username),
    INDEX idx_email (email),
    INDEX idx_user_role (user_role)
);

CREATE TABLE IF NOT EXISTS user_roles_permissions (
    role_id INT PRIMARY KEY AUTO_INCREMENT,
    role_name VARCHAR(100) UNIQUE NOT NULL,
    description TEXT,
    permissions JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_role_name (role_name)
);

CREATE TABLE IF NOT EXISTS user_sessions (
    session_id INT PRIMARY KEY AUTO_INCREMENT,
    user_id INT NOT NULL,
    session_token VARCHAR(500),
    ip_address VARCHAR(50),
    user_agent TEXT,
    login_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    last_activity_at TIMESTAMP,
    logout_at TIMESTAMP,
    is_active BOOLEAN DEFAULT TRUE,
    FOREIGN KEY (user_id) REFERENCES users(user_id) ON DELETE CASCADE,
    INDEX idx_user (user_id),
    INDEX idx_token (session_token)
);

-- ============================================================================
-- 11. REPORTS & ANALYTICS
-- ============================================================================

CREATE TABLE IF NOT EXISTS monthly_reports (
    report_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_id INT,
    report_month DATE,
    total_patients_seen INT,
    avg_wait_time_minutes INT,
    p1_cases_count INT,
    p2_cases_count INT,
    p3_cases_count INT,
    p4_cases_count INT,
    p5_cases_count INT,
    common_diagnoses JSON,
    top_symptoms JSON,
    triage_accuracy_rate DECIMAL(5,2),
    staff_productivity_score INT,
    patient_satisfaction_avg DECIMAL(5,2),
    resource_utilization JSON,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (facility_id) REFERENCES healthcare_facilities(facility_id),
    INDEX idx_facility_month (facility_id, report_month)
);

CREATE TABLE IF NOT EXISTS epidemic_tracking (
    tracking_id INT PRIMARY KEY AUTO_INCREMENT,
    facility_id INT,
    date DATE,
    disease_name VARCHAR(200),
    case_count INT,
    confirmed_cases INT,
    suspected_cases INT,
    recovered_count INT,
    mortality_count INT,
    notes TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    FOREIGN KEY (facility_id) REFERENCES healthcare_facilities(facility_id),
    INDEX idx_disease (disease_name),
    INDEX idx_date (date)
);

-- ============================================================================
-- 12. CONFIGURATION & MASTER DATA
-- ============================================================================

CREATE TABLE IF NOT EXISTS system_configuration (
    config_id INT PRIMARY KEY AUTO_INCREMENT,
    config_key VARCHAR(100) UNIQUE NOT NULL,
    config_value TEXT,
    config_type ENUM('String', 'Integer', 'Boolean', 'JSON', 'DateTime'),
    description TEXT,
    is_editable BOOLEAN DEFAULT TRUE,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS language_preferences (
    lang_id INT PRIMARY KEY AUTO_INCREMENT,
    language_code VARCHAR(10) UNIQUE,
    language_name VARCHAR(50),
    is_supported BOOLEAN DEFAULT TRUE,
    rtl_support BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS icd10_codes (
    icd_id INT PRIMARY KEY AUTO_INCREMENT,
    code VARCHAR(20) UNIQUE,
    short_description VARCHAR(200),
    long_description TEXT,
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    INDEX idx_code (code)
);

-- ============================================================================
-- 13. OFFLINE & SYNC DATA
-- ============================================================================

CREATE TABLE IF NOT EXISTS offline_assessments (
    offline_id INT PRIMARY KEY AUTO_INCREMENT,
    device_id VARCHAR(100),
    assessment_data JSON,
    patient_data JSON,
    vitals_data JSON,
    created_at TIMESTAMP,
    synced_at TIMESTAMP,
    is_synced BOOLEAN DEFAULT FALSE,
    sync_status VARCHAR(50),
    sync_error_message TEXT,
    INDEX idx_device (device_id),
    INDEX idx_synced (is_synced)
);

CREATE TABLE IF NOT EXISTS sync_queue (
    sync_id INT PRIMARY KEY AUTO_INCREMENT,
    source_table VARCHAR(100),
    record_id INT,
    operation_type ENUM('INSERT', 'UPDATE', 'DELETE'),
    data JSON,
    priority INT DEFAULT 0,
    retry_count INT DEFAULT 0,
    max_retries INT DEFAULT 3,
    is_synced BOOLEAN DEFAULT FALSE,
    sync_error TEXT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    synced_at TIMESTAMP,
    INDEX idx_synced (is_synced),
    INDEX idx_priority (priority)
);

-- ============================================================================
-- 14. ANALYTICS & PERFORMANCE
-- ============================================================================

CREATE TABLE IF NOT EXISTS api_performance_metrics (
    metric_id INT PRIMARY KEY AUTO_INCREMENT,
    endpoint_name VARCHAR(200),
    request_count INT DEFAULT 0,
    avg_response_time_ms DECIMAL(10,2),
    max_response_time_ms DECIMAL(10,2),
    error_count INT DEFAULT 0,
    last_24h_requests INT,
    created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    INDEX idx_endpoint (endpoint_name)
);

-- ============================================================================
-- CREATE INDEXES FOR OPTIMIZATION
-- ============================================================================

CREATE INDEX idx_assessment_patient_date ON triage_assessments(patient_id, encounter_date DESC);
CREATE INDEX idx_queue_facility_priority ON queue_management(facility_id, priority_level, status);
CREATE INDEX idx_vital_assessment_patient ON vital_signs(assessment_id, patient_id);
CREATE INDEX idx_staff_duty ON staff_on_duty(staff_id, date, shift_start_time);

-- ============================================================================
-- INSERT SAMPLE DATA
-- ============================================================================

INSERT INTO triage_priorities (priority_code, priority_name, icon, color_code, time_to_treat_minutes, description, action_template) VALUES
('P1', 'IMMEDIATE — Resuscitation', '🔴', '#e53935', 0, 'Patient requires immediate life-saving intervention. Unstable vitals or life-threatening condition detected.', JSON_ARRAY('Call Code Blue', 'Activate resus bay', 'IV access immediately', 'Notify senior physician')),
('P2', 'EMERGENT — High Priority', '🟠', '#f57c00', 15, 'High-risk condition. Patient could deteriorate rapidly without prompt medical attention.', JSON_ARRAY('Physician assessment within 15 min', 'ECG if chest pain', 'IV access recommended')),
('P3', 'URGENT — Moderate Priority', '🟡', '#f9a825', 60, 'Requires medical attention but not immediately life-threatening. Stable condition needing evaluation.', JSON_ARRAY('Assessment within 60 min', 'Monitor vitals every 30 min')),
('P4', 'LESS URGENT — Stable', '🟢', '#2e7d32', 120, 'Stable condition. Can wait for routine assessment without risk of deterioration.', JSON_ARRAY('Routine nursing assessment', 'Monitor for deterioration')),
('P5', 'NON-URGENT — Routine', '🔵', '#1565c0', 240, 'Non-urgent complaint. Consider redirection to outpatient clinic or general OPD for faster service.', JSON_ARRAY('Routine care pathway', 'Patient education'));

INSERT INTO symptom_master (symptom_name, symptom_code, category, severity_level, priority_mapping, keywords) VALUES
('Chest Pain', 'CHEST_PAIN', 'Cardiac', 5, 'P2', JSON_ARRAY('chest pain', 'chest discomfort', 'angina')),
('Difficulty Breathing', 'DYSPNEA', 'Respiratory', 5, 'P1', JSON_ARRAY('difficulty breathing', 'breathlessness', 'shortness of breath', 'dyspnea')),
('High Fever', 'HIGH_FEVER', 'General', 4, 'P2', JSON_ARRAY('high fever', 'temperature', 'burning', 'elevated temp')),
('Severe Headache', 'SEVERE_HEADACHE', 'Neurological', 4, 'P2', JSON_ARRAY('severe headache', 'migraine', 'head pain')),
('Unconsciousness', 'UNCONSCIOUS', 'Neurological', 5, 'P1', JSON_ARRAY('unconscious', 'fainting', 'coma', 'loss of consciousness')),
('Bleeding Heavily', 'HEAVY_BLEEDING', 'Trauma', 5, 'P1', JSON_ARRAY('bleeding', 'hemorrhage', 'bleed', 'blood loss')),
('Abdominal Pain', 'ABDOMINAL_PAIN', 'Gastrointestinal', 3, 'P3', JSON_ARRAY('abdominal pain', 'stomach pain', 'belly pain')),
('Nausea and Vomiting', 'NAUSEA_VOMITING', 'Gastrointestinal', 2, 'P3', JSON_ARRAY('nausea', 'vomiting', 'nauseous')),
('Dizziness', 'DIZZINESS', 'Neurological', 2, 'P3', JSON_ARRAY('dizziness', 'vertigo', 'lightheaded')),
('Back Pain', 'BACK_PAIN', 'Musculoskeletal', 1, 'P4', JSON_ARRAY('back pain', 'backache'));

INSERT INTO language_preferences (language_code, language_name, is_supported, rtl_support) VALUES
('en', 'English', TRUE, FALSE),
('hi', 'Hindi', TRUE, FALSE),
('ta', 'Tamil', TRUE, FALSE),
('te', 'Telugu', TRUE, FALSE),
('bn', 'Bengali', TRUE, FALSE),
('gu', 'Gujarati', TRUE, FALSE),
('mr', 'Marathi', TRUE, FALSE),
('ur', 'Urdu', TRUE, TRUE),
('pa', 'Punjabi', TRUE, FALSE),
('kn', 'Kannada', TRUE, FALSE);

INSERT INTO vital_sign_norms (age_group, min_age, max_age, gender, normal_hr_min, normal_hr_max, normal_bp_systolic, normal_bp_diastolic, normal_temp_min, normal_temp_max, normal_rr_min, normal_rr_max, normal_spo2_min) VALUES
('Adult (18-60)', 18, 60, 'All', 60, 100, '< 120', '< 80', 98.0, 99.5, 12, 20, 95.0),
('Adult (60+)', 60, 120, 'All', 55, 100, '< 130', '< 80', 97.5, 99.2, 12, 20, 94.5),
('Adolescent (13-17)', 13, 17, 'All', 60, 100, '< 120', '< 80', 98.1, 99.3, 12, 20, 96.0),
('Child (6-12)', 6, 12, 'All', 70, 110, '< 110', '< 70', 98.0, 99.5, 18, 30, 96.5),
('Toddler (1-5)', 1, 5, 'All', 80, 130, '< 100', '< 65', 98.0, 100.0, 20, 30, 97.0);

-- ============================================================================
-- END OF SCHEMA
-- ============================================================================
