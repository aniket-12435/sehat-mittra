# SEHAT मित्र - Healthcare Triage Assistant
## Complete Database Documentation & API Specifications

---

## 1. DATABASE OVERVIEW

### Database Name: `sehat_healthcare_db`

**Total Tables: 43**

The database is organized into 14 logical modules:

1. **Core Triage & Assessment** (3 tables)
2. **Patient & Assessment** (7 tables)
3. **Vital Signs & Measurements** (2 tables)
4. **Queue & Workflow Management** (2 tables)
5. **Healthcare Facility & Staff** (3 tables)
6. **Assessment Actions & Recommendations** (2 tables)
7. **Communication & Notifications** (2 tables)
8. **Feedback & Quality Assurance** (2 tables)
9. **Audit & Compliance** (3 tables)
10. **Users & Access Control** (3 tables)
11. **Reports & Analytics** (2 tables)
12. **Configuration & Master Data** (3 tables)
13. **Offline & Sync Data** (2 tables)
14. **Analytics & Performance** (1 table)

---

## 2. DETAILED TABLE SCHEMAS

### MODULE 1: CORE TRIAGE & ASSESSMENT

#### Table: `triage_priorities`
**Purpose:** Master data for ESI triage priority levels (P1-P5)

| Column Name | Type | Description |
|---|---|---|
| priority_id | INT PK | Auto-increment ID |
| priority_code | VARCHAR(10) | P1, P2, P3, P4, P5 (unique) |
| priority_name | VARCHAR(100) | Full name (e.g., "IMMEDIATE - Resuscitation") |
| icon | VARCHAR(5) | Emoji icon (🔴🟠🟡🟢🔵) |
| color_code | VARCHAR(20) | Hex color (#e53935, etc.) |
| time_to_treat_minutes | INT | Max minutes before treatment (0, 15, 60, 120, 240) |
| description | TEXT | Clinical description |
| action_template | JSON | Array of recommended actions |

**Sample Query:**
```sql
SELECT * FROM triage_priorities 
WHERE priority_code = 'P1';
```

---

#### Table: `symptom_master`
**Purpose:** Master list of all symptoms with triage mapping

| Column Name | Type | Description |
|---|---|---|
| symptom_id | INT PK | Auto-increment |
| symptom_name | VARCHAR(200) | Unique symptom name |
| symptom_code | VARCHAR(50) | Code (CHEST_PAIN, DYSPNEA, etc.) |
| category | VARCHAR(50) | Category (Cardiac, Respiratory, Neurological, etc.) |
| severity_level | INT | 1-5 scale |
| keywords | JSON | Search keywords for matching |
| priority_mapping | VARCHAR(10) | Default priority (P1-P5) |
| description | TEXT | Clinical description |
| requires_followup | BOOLEAN | Follow-up needed |
| is_active | BOOLEAN | Active/Inactive |

**Indexes:**
- `idx_symptom_name` on symptom_name
- `idx_priority_mapping` on priority_mapping
- `idx_category` on category

**Use Case:**
```sql
-- Find all critical symptoms
SELECT symptom_id, symptom_name FROM symptom_master 
WHERE priority_mapping IN ('P1', 'P2') AND is_active = TRUE;
```

---

#### Table: `medical_conditions`
**Purpose:** Comprehensive condition/disease database with ICD-10 coding

| Column Name | Type | Description |
|---|---|---|
| condition_id | INT PK | Auto-increment |
| condition_name | VARCHAR(200) | Unique condition name |
| icd10_code | VARCHAR(20) | International Classification code |
| severity_level | INT | 1-5 scale |
| associated_symptoms | JSON | Array of symptom IDs |
| default_priority | VARCHAR(10) | Default triage level |
| risk_factors | JSON | Risk factor array |
| comorbidities | JSON | Associated conditions |
| treatment_recommendations | TEXT | Treatment protocol |
| is_life_threatening | BOOLEAN | Critical indicator |

**Indexes:**
- `idx_condition_name` on condition_name
- `idx_icd10_code` on icd10_code
- `idx_severity` on severity_level

---

#### Table: `triage_rules`
**Purpose:** Rules engine for intelligent triage decisions

| Column Name | Type | Description |
|---|---|---|
| rule_id | INT PK | Auto-increment |
| rule_name | VARCHAR(200) | Descriptive rule name |
| condition_check | JSON | Conditions to evaluate |
| resulting_priority | VARCHAR(10) | Output priority |
| severity_boost | INT | Priority escalation (0-5) |
| apply_for_age_range | JSON | {min_age, max_age} |
| rule_order | INT | Execution order (1-100) |
| is_active | BOOLEAN | Enable/Disable rule |

**Example Rule:**
```json
{
  "rule_name": "Acute Myocardial Infarction",
  "condition_check": {
    "symptoms": ["CHEST_PAIN"],
    "vital_abnormalities": ["heart_rate_high", "bp_abnormal"],
    "age_threshold": 40
  },
  "resulting_priority": "P1",
  "severity_boost": 5
}
```

---

### MODULE 2: PATIENT & ASSESSMENT

#### Table: `patients`
**Purpose:** Core patient demographic and contact information

| Column Name | Type | Description |
|---|---|---|
| patient_id | INT PK | Auto-increment |
| uhid | VARCHAR(50) | Unique Health ID (unique) |
| first_name | VARCHAR(100) | First name |
| last_name | VARCHAR(100) | Last name |
| age | INT | Current age |
| gender | ENUM | Male, Female, Other, Not Specified |
| date_of_birth | DATE | Date of birth |
| blood_group | VARCHAR(5) | A+, B-, AB, O, etc. |
| contact_number | VARCHAR(20) | Phone number |
| email | VARCHAR(100) | Email address |
| address | TEXT | Full address |
| city | VARCHAR(100) | City |
| state | VARCHAR(100) | State/Province |
| pincode | VARCHAR(10) | Postal code |
| nationality | VARCHAR(100) | Nationality |
| language_preference | VARCHAR(50) | en, hi, ta, etc. |
| emergency_contact_name | VARCHAR(100) | Emergency contact name |
| emergency_contact_number | VARCHAR(20) | Emergency contact phone |
| emergency_contact_relation | VARCHAR(50) | Relationship |
| is_pregnant | BOOLEAN | Pregnancy status |
| is_disabled | BOOLEAN | Disability status |
| is_active | BOOLEAN | Active/Inactive |

**Indexes:**
- FULLTEXT search on first_name, last_name
- `idx_uhid` (unique)
- `idx_age`, `idx_city`

**Creation:**
```sql
INSERT INTO patients (
  uhid, first_name, last_name, age, gender, blood_group, 
  contact_number, city, language_preference
) VALUES (
  'UH-' + DATE_FORMAT(NOW(), '%Y%m%d') + '-001',
  'Raj', 'Kumar', 45, 'Male', 'O+',
  '9876543210', 'Delhi', 'hi'
);
```

---

#### Table: `patient_medical_history`
**Purpose:** Track patient's medical conditions and diagnoses

| Column Name | Type | Description |
|---|---|---|
| history_id | INT PK | Auto-increment |
| patient_id | INT FK | Reference to patients |
| condition_id | INT FK | Reference to medical_conditions |
| condition_name | VARCHAR(200) | Duplicate for quick access |
| onset_year | INT | Year condition started |
| status | ENUM | Active, Resolved, Managed, Unknown |
| medication_details | TEXT | Associated medications |
| diagnosis_date | DATE | Date of diagnosis |
| notes | TEXT | Clinical notes |

**Index:** `idx_patient`, `idx_status`

---

#### Table: `patient_allergies`
**Purpose:** Critical allergy information for safety

| Column Name | Type | Description |
|---|---|---|
| allergy_id | INT PK | Auto-increment |
| patient_id | INT FK | Reference to patients |
| allergen_name | VARCHAR(200) | Allergy name |
| allergen_type | ENUM | Medicine, Food, Environmental, Other |
| severity | ENUM | Mild, Moderate, Severe, Unknown |
| reaction_description | TEXT | What happens during reaction |
| onset_date | DATE | When discovered |
| is_active | BOOLEAN | Currently active |

**Critical Query:**
```sql
-- Get all active severe allergies for a patient
SELECT allergen_name, allergen_type, reaction_description 
FROM patient_allergies 
WHERE patient_id = ? AND severity = 'Severe' AND is_active = TRUE;
```

---

#### Table: `patient_medications`
**Purpose:** Current and historical medication record

| Column Name | Type | Description |
|---|---|---|
| medication_id | INT PK | Auto-increment |
| patient_id | INT FK | Reference to patients |
| drug_name | VARCHAR(200) | Medicine name |
| dosage | VARCHAR(100) | Dosage (e.g., "500mg") |
| frequency | VARCHAR(50) | Frequency (e.g., "3 times daily") |
| indication | VARCHAR(200) | Why prescribed |
| start_date | DATE | Start date |
| end_date | DATE | End date (NULL if ongoing) |
| is_current | BOOLEAN | Currently taking |
| prescribed_by_doctor | VARCHAR(100) | Doctor name |

---

#### Table: `triage_assessments`
**Purpose:** Core assessment/triage encounter record

| Column Name | Type | Description |
|---|---|---|
| assessment_id | INT PK | Auto-increment |
| patient_id | INT FK | Reference to patients (nullable for walk-ins) |
| encounter_date | DATETIME | When assessment occurred |
| presenting_complaint | TEXT | Chief complaint |
| symptom_summary | VARCHAR(500) | Quick summary |
| age_reported | INT | Age at time of assessment |
| gender_reported | VARCHAR(20) | Gender at assessment |
| onset_type | ENUM | Sudden, Gradual, Recurrent, Unknown |
| duration_hours | INT | How long symptoms present |
| pain_severity_scale | INT | 1-10 scale if applicable |
| red_flags_detected | JSON | Array of red flags found |
| comorbidity_factors | JSON | Risk factors identified |
| assigned_priority | VARCHAR(10) | P1-P5 |
| confidence_score | DECIMAL(5,2) | 0.0-1.0 confidence in triage |
| assessment_mode | ENUM | Chat, Vitals, Manual, Hybrid |
| is_online | BOOLEAN | Online vs Offline mode |
| notes | TEXT | Additional notes |

**Indexes:**
- `idx_priority` on assigned_priority
- `idx_encounter_date` on encounter_date DESC
- `idx_confidence` on confidence_score

**Complex Query (Patient History):**
```sql
SELECT a.assessment_id, a.encounter_date, a.presenting_complaint, 
       a.assigned_priority, a.confidence_score
FROM triage_assessments a
WHERE a.patient_id = ?
ORDER BY a.encounter_date DESC
LIMIT 10;
```

---

#### Table: `assessment_symptoms`
**Purpose:** Detailed symptom breakdown per assessment

| Column Name | Type | Description |
|---|---|---|
| symptom_detail_id | INT PK | Auto-increment |
| assessment_id | INT FK | Reference to triage_assessments |
| symptom_id | INT FK | Reference to symptom_master |
| symptom_name | VARCHAR(200) | Duplicate for quick access |
| reported_severity | INT | 1-5 scale as reported |
| duration_hours | INT | Duration of this symptom |
| notes | TEXT | Additional notes |

---

### MODULE 3: VITAL SIGNS & MEASUREMENTS

#### Table: `vital_signs`
**Purpose:** Record all vital sign measurements for an assessment

| Column Name | Type | Description |
|---|---|---|
| vital_id | INT PK | Auto-increment |
| assessment_id | INT FK | Reference to triage_assessments |
| patient_id | INT FK | Reference to patients |
| heart_rate | INT | Beats per minute |
| heart_rate_observation | VARCHAR(50) | High/Normal/Low |
| systolic_bp | INT | Systolic blood pressure (mmHg) |
| diastolic_bp | INT | Diastolic blood pressure (mmHg) |
| temperature_fahrenheit | DECIMAL(5,2) | Temperature in °F |
| temperature_celsius | DECIMAL(5,2) | Temperature in °C |
| respiratory_rate | INT | Breaths per minute |
| breathing_difficulty | VARCHAR(50) | Severe/Moderate/Mild/None |
| oxygen_saturation | DECIMAL(5,2) | % SpO2 (normal: 95-100) |
| blood_glucose | INT | mg/dL |
| consciousness_level | VARCHAR(50) | Alert/Drowsy/Unconscious |
| pupil_response | VARCHAR(50) | Normal/Reactive/Fixed |
| notes | TEXT | Clinical notes |
| measured_at | TIMESTAMP | When measured |

**Critical Abnormality Query:**
```sql
-- Detect critical vitals
SELECT v.*, a.patient_id, p.first_name, p.last_name
FROM vital_signs v
JOIN triage_assessments a ON v.assessment_id = a.assessment_id
JOIN patients p ON a.patient_id = p.patient_id
WHERE (v.heart_rate > 120 OR v.heart_rate < 40
   OR v.systolic_bp > 180 OR v.systolic_bp < 70
   OR v.temperature_fahrenheit > 104
   OR v.oxygen_saturation < 90)
AND v.measured_at > DATE_SUB(NOW(), INTERVAL 1 HOUR)
ORDER BY v.measured_at DESC;
```

---

#### Table: `vital_sign_norms`
**Purpose:** Reference ranges for normal vital signs by age/gender

| Column Name | Type | Description |
|---|---|---|
| norm_id | INT PK | Auto-increment |
| age_group | VARCHAR(50) | e.g., "Adult (18-60)" |
| min_age | INT | Minimum age |
| max_age | INT | Maximum age |
| gender | VARCHAR(20) | Male, Female, All |
| normal_hr_min | INT | Normal heart rate minimum |
| normal_hr_max | INT | Normal heart rate maximum |
| normal_bp_systolic | VARCHAR(20) | e.g., "< 120" |
| normal_bp_diastolic | VARCHAR(20) | e.g., "< 80" |
| normal_temp_min | DECIMAL(5,2) | °F |
| normal_temp_max | DECIMAL(5,2) | °F |
| normal_rr_min | INT | Respiratory rate min |
| normal_rr_max | INT | Respiratory rate max |
| normal_spo2_min | DECIMAL(5,2) | Minimum SpO2 % |

---

### MODULE 4: QUEUE & WORKFLOW MANAGEMENT

#### Table: `queue_management`
**Purpose:** Track patient movement through triage/treatment queues

| Column Name | Type | Description |
|---|---|---|
| queue_id | INT PK | Auto-increment |
| facility_id | INT FK | Reference to healthcare_facilities |
| assessment_id | INT FK | Reference to triage_assessments |
| patient_id | INT FK | Reference to patients |
| priority_level | VARCHAR(10) | P1-P5 |
| queue_position | INT | Current position in queue (1-based) |
| status | ENUM | Waiting, In Progress, Completed, Transferred, Left |
| wait_time_minutes | INT | Current wait time |
| entry_time | DATETIME | When entered queue |
| treatment_start_time | DATETIME | When treatment started |
| completion_time | DATETIME | When discharged |
| assigned_doctor_id | INT FK | Reference to healthcare_staff |
| notes | TEXT | Clinical notes |

**Queue Reordering Query:**
```sql
-- Get current queue for a facility, reordered by priority
SELECT q.*, p.first_name, p.last_name, p.uhid
FROM queue_management q
LEFT JOIN patients p ON q.patient_id = p.patient_id
WHERE q.facility_id = ? AND q.status = 'Waiting'
ORDER BY FIELD(q.priority_level, 'P1', 'P2', 'P3', 'P4', 'P5'),
         q.entry_time ASC;
```

---

#### Table: `queue_statistics`
**Purpose:** Daily statistics for queue performance monitoring

| Column Name | Type | Description |
|---|---|---|
| stat_id | INT PK | Auto-increment |
| facility_id | INT FK | Reference to healthcare_facilities |
| date | DATE | Date of statistics |
| total_patients | INT | Total patients seen |
| priority_p1_count | INT | P1 count |
| priority_p2_count | INT | P2 count |
| priority_p3_count | INT | P3 count |
| priority_p4_count | INT | P4 count |
| priority_p5_count | INT | P5 count |
| average_wait_time | INT | Avg wait in minutes |
| max_wait_time | INT | Maximum wait |
| total_waiting_now | INT | Current waiting |
| peak_hour | VARCHAR(10) | Busiest hour (e.g., "14:00") |
| busiest_priority | VARCHAR(10) | Most common priority |

---

### MODULE 5: HEALTHCARE FACILITY & STAFF

#### Table: `healthcare_facilities`
**Purpose:** Hospital, clinic, diagnostic center registry

| Column Name | Type | Description |
|---|---|---|
| facility_id | INT PK | Auto-increment |
| facility_name | VARCHAR(200) | Facility name |
| facility_type | ENUM | Hospital, Clinic, Diagnostic Center, Pharmacy, Ambulance, Health Post |
| license_number | VARCHAR(100) | License |
| registration_number | VARCHAR(100) | Registration |
| address | TEXT | Full address |
| city | VARCHAR(100) | City |
| state | VARCHAR(100) | State |
| pincode | VARCHAR(10) | Postal code |
| contact_number | VARCHAR(20) | Phone |
| email | VARCHAR(100) | Email |
| latitude | DECIMAL(10,8) | GPS coordinate |
| longitude | DECIMAL(11,8) | GPS coordinate |
| established_year | INT | Year founded |
| total_beds | INT | Total beds |
| icu_beds | INT | ICU beds |
| emergency_beds | INT | Emergency dept beds |
| ambulance_count | INT | Ambulance fleet size |
| has_24hr_operation | BOOLEAN | 24-hour operation |
| is_verified | BOOLEAN | Verified by authorities |
| is_active | BOOLEAN | Currently active |

**Nearby Facility Query:**
```sql
-- Find nearest hospital within 10km
SELECT facility_id, facility_name, contact_number, distance_km
FROM (
  SELECT *, 
    (6371 * acos(
      cos(radians(?) * cos(radians(latitude)) * 
      cos(radians(longitude) - radians(?)) + 
      sin(radians(?)) * sin(radians(latitude))
    )) as distance_km
  FROM healthcare_facilities
  WHERE facility_type = 'Hospital' AND is_active = TRUE
) as distances
WHERE distance_km <= 10
ORDER BY distance_km ASC;
```

---

#### Table: `healthcare_staff`
**Purpose:** Staff member registry

| Column Name | Type | Description |
|---|---|---|
| staff_id | INT PK | Auto-increment |
| facility_id | INT FK | Reference to healthcare_facilities |
| first_name | VARCHAR(100) | First name |
| last_name | VARCHAR(100) | Last name |
| staff_role | ENUM | Doctor, Nurse, Triage Officer, Paramedic, Administrator, Others |
| designation | VARCHAR(100) | Job title |
| specialization | VARCHAR(100) | Medical specialty |
| registration_number | VARCHAR(100) | Medical registration |
| medical_license_number | VARCHAR(100) | License number |
| contact_number | VARCHAR(20) | Mobile |
| email | VARCHAR(100) | Email |
| shift_timing | VARCHAR(50) | e.g., "9AM-5PM" |
| is_available | BOOLEAN | Currently available |
| is_active | BOOLEAN | Active staff |

---

#### Table: `staff_on_duty`
**Purpose:** Track staff shifts and workload

| Column Name | Type | Description |
|---|---|---|
| duty_id | INT PK | Auto-increment |
| staff_id | INT FK | Reference to healthcare_staff |
| facility_id | INT FK | Reference to healthcare_facilities |
| date | DATE | Date of duty |
| shift_start_time | TIME | Start time |
| shift_end_time | TIME | End time |
| current_status | ENUM | On Duty, On Break, Off Duty |
| patients_handled | INT | Number of patients |

---

### MODULE 6: ASSESSMENT ACTIONS & RECOMMENDATIONS

#### Table: `assessment_actions`
**Purpose:** Recommended actions/interventions for each assessment

| Column Name | Type | Description |
|---|---|---|
| action_id | INT PK | Auto-increment |
| assessment_id | INT FK | Reference to triage_assessments |
| action_type | ENUM | Call Code Blue, IV Access, Physician Consultation, ECG, Blood Test, Imaging, Monitoring, Medication, Admission, Referral, Discharge, Other |
| action_description | TEXT | Detailed description |
| urgency | VARCHAR(50) | Immediate, Urgent, Standard |
| status | ENUM | Pending, In Progress, Completed, Cancelled |
| assigned_to | INT FK | Reference to healthcare_staff |
| due_at | DATETIME | When action due |
| completed_at | DATETIME | When completed |
| notes | TEXT | Notes on completion |

---

#### Table: `treatment_recommendations`
**Purpose:** Standard treatment protocols by condition and priority

| Column Name | Type | Description |
|---|---|---|
| recommendation_id | INT PK | Auto-increment |
| condition_id | INT FK | Reference to medical_conditions |
| priority_level | VARCHAR(10) | P1-P5 |
| recommended_department | VARCHAR(100) | ED, ICU, Ward, OPD, etc. |
| treatment_protocol | TEXT | Treatment steps |
| investigation_required | JSON | Tests needed |
| medications_suggested | JSON | Drug names and dosages |
| monitoring_requirements | TEXT | Monitoring needed |
| referral_criteria | TEXT | When to refer |
| admission_required | BOOLEAN | Needs admission |
| estimated_stay_days | INT | Expected LOS |
| follow_up_days | INT | Follow-up after discharge |
| is_protocol_active | BOOLEAN | Current protocol |

---

### MODULE 7: COMMUNICATION & NOTIFICATIONS

#### Table: `notifications`
**Purpose:** System-wide notification management

| Column Name | Type | Description |
|---|---|---|
| notification_id | INT PK | Auto-increment |
| recipient_type | ENUM | Patient, Staff, Doctor, Admin, Facility |
| recipient_id | INT | ID of recipient |
| notification_type | ENUM | Assessment Complete, Priority Update, Appointment, Reminder, Alert, System, Emergency |
| title | VARCHAR(200) | Notification title |
| message | TEXT | Full message |
| priority_level | ENUM | Low, Medium, High, Critical |
| is_read | BOOLEAN | Read status |
| read_at | TIMESTAMP | When read |
| delivery_channel | ENUM | In-App, SMS, Email, WhatsApp, Push |
| created_at | TIMESTAMP | Creation time |

**Send Critical Alert Query:**
```sql
INSERT INTO notifications 
(recipient_type, recipient_id, notification_type, title, message, priority_level, delivery_channel)
VALUES ('Doctor', ?, 'Emergency', 'P1 ALERT: Cardiac Arrest', 
        'Patient requires immediate Code Blue', 'Critical', 'Push');
```

---

#### Table: `emergency_alerts`
**Purpose:** Track critical emergency situations

| Column Name | Type | Description |
|---|---|---|
| alert_id | INT PK | Auto-increment |
| patient_id | INT FK | Reference to patients |
| assessment_id | INT FK | Reference to triage_assessments |
| alert_type | ENUM | P1 Priority, Cardiac Arrest, Anaphylaxis, Stroke, Severe Trauma, Other Critical |
| alert_message | TEXT | Alert details |
| triggered_at | DATETIME | When triggered |
| acknowledged_by | INT FK | Reference to healthcare_staff |
| acknowledged_at | DATETIME | When acknowledged |
| response_status | ENUM | Pending, Responded, Cancelled |
| nearest_hospital_recommended | INT FK | Reference to healthcare_facilities |
| ambulance_requested | BOOLEAN | Ambulance called |

---

### MODULE 8: FEEDBACK & QUALITY ASSURANCE

#### Table: `assessment_feedback`
**Purpose:** Clinician feedback on assessment accuracy

| Column Name | Type | Description |
|---|---|---|
| feedback_id | INT PK | Auto-increment |
| assessment_id | INT FK | Reference to triage_assessments |
| patient_id | INT FK | Reference to patients |
| final_diagnosis | VARCHAR(200) | Confirmed diagnosis |
| final_condition_id | INT FK | Reference to medical_conditions |
| actual_priority | VARCHAR(10) | Confirmed priority |
| triage_accuracy | BOOLEAN | Was AI assessment correct? |
| feedback_comments | TEXT | Clinician feedback |
| patient_satisfaction_score | INT | 1-5 scale |
| clinical_notes | TEXT | Clinical observations |
| clinician_name | VARCHAR(100) | Clinician name |
| clinician_registration_number | VARCHAR(100) | License number |
| follow_up_required | BOOLEAN | Needs follow-up |

**Accuracy Analysis Query:**
```sql
-- Calculate daily accuracy rate
SELECT 
  DATE(a.encounter_date) as date,
  COUNT(*) as total_assessments,
  SUM(IF(f.triage_accuracy = TRUE, 1, 0)) as correct,
  ROUND(SUM(IF(f.triage_accuracy = TRUE, 1, 0)) * 100 / COUNT(*), 2) as accuracy_percentage,
  AVG(f.patient_satisfaction_score) as avg_satisfaction
FROM triage_assessments a
LEFT JOIN assessment_feedback f ON a.assessment_id = f.assessment_id
WHERE a.encounter_date >= DATE_SUB(NOW(), INTERVAL 1 DAY)
GROUP BY DATE(a.encounter_date)
ORDER BY date DESC;
```

---

#### Table: `quality_metrics`
**Purpose:** Daily quality and performance metrics

| Column Name | Type | Description |
|---|---|---|
| metric_id | INT PK | Auto-increment |
| facility_id | INT FK | Reference to healthcare_facilities |
| date | DATE | Date of metrics |
| total_assessments | INT | Total assessments performed |
| accurate_assessments | INT | Correct triage decisions |
| accuracy_percentage | DECIMAL(5,2) | % accuracy |
| average_assessment_time_seconds | INT | Avg time taken |
| patient_satisfaction_avg | DECIMAL(5,2) | 1-5 scale |
| protocol_compliance_percentage | DECIMAL(5,2) | % following protocol |
| false_positive_p1 | INT | Incorrectly marked P1 |
| false_negative_p1 | INT | Missed P1 cases |
| missed_diagnoses | INT | Cases with wrong diagnosis |

---

### MODULE 9: AUDIT & COMPLIANCE

#### Table: `audit_logs`
**Purpose:** Track all data modifications for compliance

| Column Name | Type | Description |
|---|---|---|
| log_id | INT PK | Auto-increment |
| user_id | INT | User making change |
| action_type | VARCHAR(100) | INSERT, UPDATE, DELETE, VIEW, EXPORT |
| entity_type | VARCHAR(100) | patients, assessments, vitals, etc. |
| entity_id | INT | ID of entity modified |
| old_values | JSON | Previous values |
| new_values | JSON | New values |
| ip_address | VARCHAR(50) | IP address |
| user_agent | TEXT | Browser info |
| created_at | TIMESTAMP | When change made |

---

#### Table: `system_logs`
**Purpose:** Application error and performance logging

| Column Name | Type | Description |
|---|---|---|
| log_id | INT PK | Auto-increment |
| log_level | ENUM | DEBUG, INFO, WARNING, ERROR, CRITICAL |
| log_message | TEXT | Log message |
| error_code | VARCHAR(50) | Error code |
| error_trace | TEXT | Stack trace |
| module_name | VARCHAR(100) | Module where error occurred |
| created_at | TIMESTAMP | When logged |

---

#### Table: `data_privacy_logs`
**Purpose:** HIPAA/GDPR compliance tracking

| Column Name | Type | Description |
|---|---|---|
| privacy_log_id | INT PK | Auto-increment |
| action_type | ENUM | Access, Modification, Export, Delete, Anonymize |
| patient_id | INT FK | Reference to patients |
| user_id | INT | User performing action |
| data_accessed | VARCHAR(500) | What data accessed |
| purpose | VARCHAR(200) | Why accessed |
| justification | TEXT | Clinical justification |
| compliance_check | BOOLEAN | Verified compliant |
| created_at | TIMESTAMP | When accessed |

---

### MODULE 10: USERS & ACCESS CONTROL

#### Table: `users`
**Purpose:** System user accounts and authentication

| Column Name | Type | Description |
|---|---|---|
| user_id | INT PK | Auto-increment |
| username | VARCHAR(100) | Unique username |
| email | VARCHAR(100) | Unique email |
| password_hash | VARCHAR(255) | Bcrypt hash |
| first_name | VARCHAR(100) | First name |
| last_name | VARCHAR(100) | Last name |
| user_role | ENUM | Admin, Doctor, Nurse, Triage Officer, Patient, Facility Manager |
| facility_id | INT FK | Reference to healthcare_facilities |
| staff_id | INT FK | Reference to healthcare_staff |
| patient_id | INT FK | Reference to patients |
| is_verified | BOOLEAN | Email verified |
| is_active | BOOLEAN | Account active |
| last_login | TIMESTAMP | Last login time |
| password_changed_at | TIMESTAMP | Last password change |

---

#### Table: `user_roles_permissions`
**Purpose:** Role-based access control (RBAC)

| Column Name | Type | Description |
|---|---|---|
| role_id | INT PK | Auto-increment |
| role_name | VARCHAR(100) | Admin, Doctor, etc. |
| description | TEXT | Role description |
| permissions | JSON | Array of permissions |

**Sample Permissions JSON:**
```json
{
  "admin": [
    "users.create", "users.read", "users.update", "users.delete",
    "system.manage", "reports.view", "audit.access"
  ],
  "doctor": [
    "assessments.create", "assessments.read", "assessments.update",
    "vitals.view", "recommendations.create", "medications.manage"
  ],
  "triage_officer": [
    "assessments.create", "assessments.read", "vitals.record",
    "patients.search", "queue.view"
  ],
  "patient": [
    "assessments.read_own", "vitals.view_own", "history.view_own"
  ]
}
```

---

#### Table: `user_sessions`
**Purpose:** Track active user sessions

| Column Name | Type | Description |
|---|---|---|
| session_id | INT PK | Auto-increment |
| user_id | INT FK | Reference to users |
| session_token | VARCHAR(500) | JWT token |
| ip_address | VARCHAR(50) | IP address |
| user_agent | TEXT | Browser/app info |
| login_at | TIMESTAMP | Login time |
| last_activity_at | TIMESTAMP | Last activity |
| logout_at | TIMESTAMP | Logout time |
| is_active | BOOLEAN | Currently active |

---

### MODULE 11: REPORTS & ANALYTICS

#### Table: `monthly_reports`
**Purpose:** Aggregated monthly performance reports

| Column Name | Type | Description |
|---|---|---|
| report_id | INT PK | Auto-increment |
| facility_id | INT FK | Reference to healthcare_facilities |
| report_month | DATE | Month of report |
| total_patients_seen | INT | Total patients |
| avg_wait_time_minutes | INT | Average wait |
| p1_cases_count | INT | P1 cases |
| p2_cases_count | INT | P2 cases |
| p3_cases_count | INT | P3 cases |
| p4_cases_count | INT | P4 cases |
| p5_cases_count | INT | P5 cases |
| common_diagnoses | JSON | Top diagnoses |
| top_symptoms | JSON | Top symptoms |
| triage_accuracy_rate | DECIMAL(5,2) | Accuracy % |
| staff_productivity_score | INT | 0-100 score |
| patient_satisfaction_avg | DECIMAL(5,2) | 1-5 scale |
| resource_utilization | JSON | Bed, staff utilization |

---

#### Table: `epidemic_tracking`
**Purpose:** Disease surveillance for epidemiology

| Column Name | Type | Description |
|---|---|---|
| tracking_id | INT PK | Auto-increment |
| facility_id | INT FK | Reference to healthcare_facilities |
| date | DATE | Reporting date |
| disease_name | VARCHAR(200) | Disease name |
| case_count | INT | New cases |
| confirmed_cases | INT | Lab confirmed |
| suspected_cases | INT | Suspected |
| recovered_count | INT | Recovered |
| mortality_count | INT | Deaths |
| notes | TEXT | Additional notes |

---

### MODULE 12: CONFIGURATION & MASTER DATA

#### Table: `system_configuration`
**Purpose:** System-wide configuration settings

| Column Name | Type | Description |
|---|---|---|
| config_id | INT PK | Auto-increment |
| config_key | VARCHAR(100) | Key (UNIQUE) |
| config_value | TEXT | Configuration value |
| config_type | ENUM | String, Integer, Boolean, JSON, DateTime |
| description | TEXT | What this config does |
| is_editable | BOOLEAN | Can be edited via UI |

**Common Configs:**
```sql
INSERT INTO system_configuration (config_key, config_value, config_type) VALUES
('SYSTEM_NAME', 'SEHAT मित्र', 'String'),
('MAX_WAIT_TIME_HOURS', '4', 'Integer'),
('OFFLINE_MODE_ENABLED', 'true', 'Boolean'),
('EMERGENCY_AMBULANCE_NUMBER', '108', 'String'),
('P1_AUTO_ALERT_ENABLED', 'true', 'Boolean');
```

---

#### Table: `language_preferences`
**Purpose:** Supported languages in the system

| Column Name | Type | Description |
|---|---|---|
| lang_id | INT PK | Auto-increment |
| language_code | VARCHAR(10) | ISO 639-1 code (en, hi, ta) |
| language_name | VARCHAR(50) | English name |
| is_supported | BOOLEAN | Currently supported |
| rtl_support | BOOLEAN | Right-to-left script |

---

#### Table: `icd10_codes`
**Purpose:** ICD-10 medical classification reference

| Column Name | Type | Description |
|---|---|---|
| icd_id | INT PK | Auto-increment |
| code | VARCHAR(20) | ICD-10 code |
| short_description | VARCHAR(200) | Short description |
| long_description | TEXT | Full description |
| is_active | BOOLEAN | Currently in use |

---

### MODULE 13: OFFLINE & SYNC DATA

#### Table: `offline_assessments`
**Purpose:** Store assessments created offline for later sync

| Column Name | Type | Description |
|---|---|---|
| offline_id | INT PK | Auto-increment |
| device_id | VARCHAR(100) | Device identifier |
| assessment_data | JSON | Full assessment data |
| patient_data | JSON | Patient info |
| vitals_data | JSON | Vital signs |
| created_at | TIMESTAMP | When created (device time) |
| synced_at | TIMESTAMP | When synced to server |
| is_synced | BOOLEAN | Sync status |
| sync_status | VARCHAR(50) | Pending, Synced, Failed |
| sync_error_message | TEXT | Error if failed |

---

#### Table: `sync_queue`
**Purpose:** Queue for bi-directional data synchronization

| Column Name | Type | Description |
|---|---|---|
| sync_id | INT PK | Auto-increment |
| source_table | VARCHAR(100) | patients, assessments, etc. |
| record_id | INT | ID of record |
| operation_type | ENUM | INSERT, UPDATE, DELETE |
| data | JSON | Data to sync |
| priority | INT | 0-10 (higher = more urgent) |
| retry_count | INT | Current retry count |
| max_retries | INT | Maximum retries (default 3) |
| is_synced | BOOLEAN | Synced status |
| sync_error | TEXT | Error message |
| created_at | TIMESTAMP | When queued |
| synced_at | TIMESTAMP | When synced |

---

### MODULE 14: ANALYTICS & PERFORMANCE

#### Table: `api_performance_metrics`
**Purpose:** API performance tracking

| Column Name | Type | Description |
|---|---|---|
| metric_id | INT PK | Auto-increment |
| endpoint_name | VARCHAR(200) | API endpoint |
| request_count | INT | Total requests |
| avg_response_time_ms | DECIMAL(10,2) | Average response time |
| max_response_time_ms | DECIMAL(10,2) | Max response time |
| error_count | INT | Number of errors |
| last_24h_requests | INT | Requests in last 24h |

---

## 3. DATABASE RELATIONSHIPS (ER DIAGRAM)

```
patients (1) ─────────────→ (N) patient_medical_history
           ├─────────────→ (N) patient_allergies
           ├─────────────→ (N) patient_medications
           ├─────────────→ (N) triage_assessments
           └─────────────→ (N) vital_signs

triage_assessments (1) ─────────────→ (N) assessment_symptoms
                    ├─────────────→ (N) vital_signs
                    ├─────────────→ (N) assessment_actions
                    ├─────────────→ (N) queue_management
                    ├─────────────→ (N) assessment_feedback
                    └─────────────→ (1) triage_priorities

medical_conditions (1) ─────────────→ (N) patient_medical_history
                    ├─────────────→ (N) treatment_recommendations
                    └─────────────→ (1) triage_rules

healthcare_facilities (1) ─────────────→ (N) healthcare_staff
                       ├─────────────→ (N) queue_management
                       ├─────────────→ (N) queue_statistics
                       ├─────────────→ (N) staff_on_duty
                       ├─────────────→ (N) monthly_reports
                       └─────────────→ (N) epidemic_tracking

healthcare_staff (1) ─────────────→ (N) staff_on_duty
                  ├─────────────→ (N) assessment_actions
                  └─────────────→ (1) users
```

---

## 4. KEY FEATURES & INDEXES

### Performance Optimization
- **Composite Indexes** on frequently joined columns
- **Full-text Search** on patient names
- **Partial Indexes** for filtering (is_active, is_current)
- **Covering Indexes** for common queries

### Data Integrity
- **Foreign Key Constraints** ensure referential integrity
- **UNIQUE Constraints** on UHID, username, email
- **NOT NULL** constraints on critical fields
- **ENUM validation** for restricted values

### Scalability
- **Partitioning by date** for large tables (triage_assessments, audit_logs)
- **Archive tables** for historical data
- **Materialized Views** for reporting
- **Horizontal scaling** support via facility_id

---

## 5. COMMON SQL QUERIES

### Get Patient's Full History
```sql
SELECT 
  p.*,
  COUNT(DISTINCT ta.assessment_id) as total_assessments,
  GROUP_CONCAT(DISTINCT pm.condition_name) as medical_history,
  GROUP_CONCAT(DISTINCT pa.allergen_name) as allergies,
  MAX(ta.encounter_date) as last_visit
FROM patients p
LEFT JOIN triage_assessments ta ON p.patient_id = ta.patient_id
LEFT JOIN patient_medical_history pm ON p.patient_id = pm.patient_id
LEFT JOIN patient_allergies pa ON p.patient_id = pa.patient_id
WHERE p.uhid = ?
GROUP BY p.patient_id;
```

### Real-time Queue Status
```sql
SELECT 
  qm.priority_level,
  COUNT(*) as patient_count,
  AVG(TIMESTAMPDIFF(MINUTE, qm.entry_time, NOW())) as avg_wait_minutes,
  MIN(qm.entry_time) as earliest_entry_time
FROM queue_management qm
WHERE qm.facility_id = ? AND qm.status = 'Waiting'
GROUP BY qm.priority_level
ORDER BY FIELD(qm.priority_level, 'P1', 'P2', 'P3', 'P4', 'P5');
```

### Daily Performance Report
```sql
SELECT 
  DATE(a.encounter_date) as assessment_date,
  COUNT(DISTINCT a.assessment_id) as total_assessments,
  COUNT(DISTINCT CASE WHEN a.assigned_priority = 'P1' THEN a.assessment_id END) as p1_count,
  COUNT(DISTINCT CASE WHEN a.assigned_priority = 'P2' THEN a.assessment_id END) as p2_count,
  COUNT(DISTINCT CASE WHEN f.triage_accuracy = TRUE THEN f.feedback_id END) as accurate_assessments,
  ROUND(COUNT(DISTINCT CASE WHEN f.triage_accuracy = TRUE THEN f.feedback_id END) * 100 / 
        COUNT(DISTINCT a.assessment_id), 2) as accuracy_percentage,
  AVG(f.patient_satisfaction_score) as avg_satisfaction
FROM triage_assessments a
LEFT JOIN assessment_feedback f ON a.assessment_id = f.assessment_id
WHERE a.facility_id = ?
GROUP BY DATE(a.encounter_date)
ORDER BY assessment_date DESC;
```

---

## 6. IMPLEMENTATION ROADMAP

### Phase 1: Core Tables (Week 1)
- patients, triage_assessments, symptom_master, triage_priorities
- vital_signs, medical_conditions

### Phase 2: Operations (Week 2)
- queue_management, healthcare_facilities, healthcare_staff
- assessment_actions, treatment_recommendations

### Phase 3: Analytics & Quality (Week 3)
- assessment_feedback, quality_metrics, monthly_reports
- audit_logs, data_privacy_logs

### Phase 4: Advanced Features (Week 4)
- offline_assessments, sync_queue
- epidemic_tracking, api_performance_metrics

---

This comprehensive database documentation provides complete specifications for implementing a production-ready healthcare triage system.
