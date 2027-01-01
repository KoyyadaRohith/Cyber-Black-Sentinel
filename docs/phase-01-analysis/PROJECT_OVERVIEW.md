# Project Overview  Cyber Black Sentinel (V1.0)

**Document Status:** Phase 1  Approved Baseline Specification  
**Project Name:** Cyber Black Sentinel  
**Full Project Title:** Cyber Black Sentinel – Central Management System in Security Operations  
**Project Type:** Web-Based Security Operations Management Application  
**Domain:** Cybersecurity / Security Operations Centre (SOC)  

---

## 1. Executive Summary

**Cyber Black Sentinel** is a web-based Security Operations Centre (SOC) management application designed to provide students, cybersecurity trainees, and junior SOC analysts with a centralized, practical workspace for routine security analysis and investigation.

In typical SOC workflows, analysts switch between disconnected utilities for log inspection, threat intelligence lookups, data decoding, incident tracking, and report generation. Cyber Black Sentinel consolidates these core workflows into **six structured, interconnected modules** backed by a React + Vite + Tailwind CSS frontend, a Python + Flask REST API backend, a pre-trained Scikit-learn machine learning and Sigma/rule-based detection engine, and an existing Supabase (PostgreSQL, Auth, Storage, Row Level Security) platform.

This document establishes the Phase 1 project identity, problem context, vision, scope boundaries, and stakeholder profile prior to Phase 2 implementation.

---

## 2. Project Background & Problem Statement

### 2.1 Background

Modern organizations face an increasing volume and variety of cybersecurity threats and security incidents. Junior SOC analysts and cybersecurity learners must routinely:

- Examine raw security logs from diverse sources to distinguish normal activity from suspicious or malicious behavior.
- Extract and investigate Indicators of Compromise (IOCs) such as IP addresses, domains, URLs, and file hashes.
- Decode obfuscated payloads, inspect authentication tokens, compute file hashes, and handle encrypted snippets.
- Record, track, and update security incidents with traceable evidence.
- Compile clear, auditable PDF reports for review and escalation.

### 2.2 Problem Statement

For students, trainees, and junior analysts, performing these tasks across separate command-line tools, browser extensions, online decoders, spreadsheets, and standalone threat-intelligence portals creates workflow friction, inconsistent evidence tracking, and steep learning curves. Conversely, full enterprise SIEM/SOAR platforms are often too complex, resource-heavy, or opaque for academic learning and entry-level SOC practice.

### 2.3 Proposed Solution

Cyber Black Sentinel bridges this gap by offering a clean, light-enterprise web application that unifies six essential SOC workflows in one cohesive platform, preserving raw evidence traceability and clearly separating automated ML predictions, rule matches, and external threat-intelligence lookups.

---

## 3. Project Vision & Objectives

### 3.1 Vision

Build a practical, realistic, secure, and maintainable centralized SOC analyst workspace that simplifies routine security analysis and investigation workflows through six connected modules, suitable for an academic software engineering project with clear potential for future expansion.

### 3.2 Core Objectives

1. **Centralize Core SOC Workflows:** Unify dashboard monitoring, log analysis, IOC threat investigation, local decoding/cryptography, incident management, and PDF reporting into a single application.
2. **Automate Log Format Identification & Triage:** Allow analysts to upload supported log files directly without manual source selection, automatically identifying formats, parsing records, and classifying events using pre-trained ML models and supported Sigma/rule-based detections.
3. **Provide Structured Threat Intelligence:** Investigate IP addresses, domains, URLs, and file hashes through exactly three integrated services**WHOIS**, **VirusTotal**, and **AbuseIPDB**with both independent tool results and consolidated investigation summaries.
4. **Ensure Safe Local Utility Operations:** Offer browser-side encoding/decoding, hashing, JWT inspection, and AES-256-GCM encryption/decryption without external decoding APIs or execution of decoded payloads.
5. **Maintain Evidence Traceability:** Link incidents, findings, threat lookups, and generated PDFs back to original source records without destructive cascading deletes.
6. **Standardize Security Reporting:** Automatically register all generated PDFs into a central Report Library and support multi-PDF upload and database-backed consolidated summary generation.

---

## 4. Target Users & Personas

| User Group | Description | Primary Needs |
| :--- | :--- | :--- |
| **Students Learning SOC Operations** | Undergraduate/graduate cybersecurity or software engineering students | Guided, intuitive UI; clear separation between ML predictions, rule matches, and external intel |
| **Cybersecurity Trainees** | Learners practicing log triage, IOC enrichment, and incident documentation | Realistic end-to-end workflows from raw log upload to PDF reporting |
| **Junior SOC Analysts** | Entry-level analysts handling Tier-1 triage and initial investigation | Fast log filtering, IOC transfer between modules, and structured incident tracking |
| **Security Analysts (General)** | Analysts needing a lightweight centralized environment for basic analysis | Reliable evidence preservation, repeatable PDF outputs, and clean data presentation |

---

## 5. Finalized Application Scope (Six-Module Boundary)

Cyber Black Sentinel V1.0 consists of **exactly six top-level modules**:

1. **Dashboard**  Centralized overview of security activity, statistics, recent actions, and quick navigation.
2. **Log Analysis**  Direct log upload, automatic format detection, parsing, normalization, ML + rule/Sigma classification, IOC extraction, and summary/logs/filtered PDFs.
3. **Threat Detection**  IOC investigation (IPs, domains, URLs, file hashes) using **WHOIS**, **VirusTotal**, and **AbuseIPDB** only, with separate tool cards and consolidated overall results.
4. **Decode**  Local **Decode & Encode**, **Hash Analyzer**, **JWT Inspector**, and **AES-256-GCM Encryption & Decryption**.
5. **Incident Management**  Full CRUD management (`Open`, `Investigating`, `Resolved`) linked to findings from other modules or manual entry.
6. **Automation & Reports**  Reports Dashboard, filtered report generation, central Report Library, and multi-PDF/record-based consolidated summary generation.

### Explicit V1.0 Exclusions

To prevent scope creep and maintain architectural clarity, the following are **excluded** from V1.0 top-level modules and features:

- No separate top-level modules for ML model training, data preprocessing, threat intelligence, alert management, recommendations, or continuous learning.
- ML model training occurs offline during development (Phase 3), never triggered by analyst log uploads at runtime.
- No manual log-source selection step during log upload.
- Threat Detection excludes **Defang**, **separate RDAP**, **Sandbox analysis**, and any additional threat-intelligence platforms beyond WHOIS, VirusTotal, and AbuseIPDB.
- Incident Management excludes enterprise SOAR automated response playbooks and complex multi-tier case-management hierarchies.
- UI avoids hacker/terminal themes, gaming aesthetics, excessive neon, heavy glassmorphism, or overloaded charts.

---

## 6. Current Phase Status & Governance

- **Current Phase:** Phase 1  Project Analysis, Requirements Engineering & Documentation.
- **Workspace Status:** Fresh workspace initialized; no Phase 2 application code or folders created.
- **Dataset Status:** **Pending Owner-Provided Dataset** (to be manually placed by the project owner in Phase 3).
- **Supabase Live Audit Status:** **Pending / Access Unavailable** during Phase 1; existing Supabase project preserved untouched.
- **Miro Design Board:** `https://miro.com/app/board/uXjVEJG42II=/` (read-only review tracked in [MIRO_DESIGN_REVIEW.md](file:///c:/Users/koyya/OneDrive/%E3%83%89%E3%82%AD%E3%83%A5%E3%83%A1%E3%83%B3%E3%83%88/3rd%20Year%20ARR%20UNI/2nd%20Term%20ARR%20UNI/Software%20Engineering/Projectz/Cyber%20Black%20Sentinel/docs/phase-01-analysis/MIRO_DESIGN_REVIEW.md)).
