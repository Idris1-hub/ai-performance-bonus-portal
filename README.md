# AI-Based Performance & Bonus Management Portal

An end-to-end automated platform that streamlines employee performance evaluation and incentive allocation using a 3-tier software architecture.

## 📋 Overview

This platform was built to help organizations digitize and automate the process of evaluating employee performance and calculating bonuses. It replaces manual, error-prone evaluation methods with a structured, data-driven system that improves accuracy, transparency, and efficiency in the incentive allocation process.

## ✨ Key Features

- **Automated Performance Evaluation** — Structured workflows for evaluating employee performance based on defined criteria
- **Smart Bonus Allocation** — Data-driven calculation of incentives based on performance metrics
- **Data Analytics** — Advanced data analysis using Python (Pandas) to generate insights from performance data
- **Secure Database Management** — Well-structured MySQL schema for storing and managing employee and evaluation data
- **RESTful API Integration** — Robust backend APIs connecting the frontend, backend, and data layers

## 🏗️ Architecture

The system follows a **3-tier architecture**:

1. **Presentation Layer (Frontend)** — User interface for interacting with the system
2. **Application Layer (Backend)** — Business logic built with Node.js and Python (Flask)
3. **Data Layer** — MySQL database for persistent storage

## 🛠️ Tech Stack

| Category | Technology |
|---|---|
| Backend | Node.js, Python (Flask) |
| Database | MySQL |
| Data Analysis | Pandas, Anaconda |
| API | RESTful APIs |

## 🧪 Testing & Validation

This project was rigorously tested and validated through:
- **Requirements Engineering** — A survey of 40 local industry professionals to gather and shape functional requirements
- **Black-Box Testing** — Functional testing to verify system behavior against requirements
- **User Evaluation** — Usability testing with 15 participants to refine the user experience

## 🚀 Getting Started

### Prerequisites
- Node.js installed
- Python 3.x with Flask
- MySQL Server

### Installation

```bash
# Clone the repository
git clone https://github.com/Idris1-hub/ai-performance-bonus-portal.git

# Navigate to the project folder
cd ai-performance-bonus-portal

# Install Node.js dependencies
npm install

# Install Python dependencies (if a requirements.txt is present)
pip install -r requirements.txt
```

### Running the Application

```bash
# Start the servers
./start_servers.bat
```

> **Note:** Configure your MySQL database connection settings before running the application.

## 📁 Project Structure

```
├── Backend/          # Server-side logic (Node.js & Python/Flask)
├── Frontend/         # Client-side application
├── .gitignore
├── package.json
└── start_servers.bat
```

## 👤 Author

**Idris Hamed**
AI Engineer | Full-Stack Developer
📧 edree988s@gmail.com
📍 Sultanate of Oman

## 📄 License

This project is open for educational and portfolio purposes.
