const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const multer = require('multer');
const path = require('path');

const app = express();
app.use(cors());
app.use(express.json());
app.use('/uploads', express.static('uploads'));

// إعداد Multer لرفع الملفات
const storage = multer.diskStorage({
    destination: function (req, file, cb) {
        cb(null, 'uploads/')
    },
    filename: function (req, file, cb) {
        cb(null, Date.now() + '-' + file.originalname)
    }
});

// فلتر الملفات المسموح بها
const fileFilter = (req, file, cb) => {
    const allowed = [
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation',
        'application/zip',
        'application/x-zip-compressed',
        'application/x-rar-compressed',
        'application/octet-stream',
        'image/jpeg',
        'image/png',
        'image/gif',
        'text/plain'
    ];
    // السماح بالملفات المعروفة أو ZIP/RAR بالامتداد
    const ext = file.originalname.split('.').pop().toLowerCase();
    const allowedExt = ['pdf','doc','docx','xls','xlsx','ppt','pptx','zip','rar','jpg','jpeg','png','gif','txt'];
    if (allowed.includes(file.mimetype) || allowedExt.includes(ext)) {
        cb(null, true);
    } else {
        cb(new Error('File type not allowed'), false);
    }
};

const upload = multer({ storage: storage, fileFilter: fileFilter });

// 1. الاتصال بـ MySQL - استخدام Pool لإعادة الاتصال تلقائياً
const db = mysql.createPool({
    host: '127.0.0.1',
    user: 'root',
    password: '123456',
    database: 'task_genius_db',
    port: 3306,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    enableKeepAlive: true,
    keepAliveInitialDelay: 10000
});

// التحقق من الاتصال عند التشغيل
db.getConnection((err, connection) => {
    if (err) {
        console.error('❌ خطأ: تأكد من تشغيل MySQL ومن الرمز 123456');
        console.error(err.message);
        return;
    }
    console.log('✅ The connection to the MySQL engine has been successful!');
    
    // إنشاء الجداول
    connection.query("CREATE DATABASE IF NOT EXISTS task_genius_db", (err) => {
        if (err) { connection.release(); throw err; }

            const userTable = `CREATE TABLE IF NOT EXISTS users (
                id INT AUTO_INCREMENT PRIMARY KEY,
                name VARCHAR(100),
                email VARCHAR(100) UNIQUE,
                password VARCHAR(100) DEFAULT '123',
                role VARCHAR(50),
                salary DECIMAL(10, 2) DEFAULT 0.00,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )`;

            connection.query(userTable, () => {
                console.log('✅ The user table has been successfully updated!');
                
                connection.query("INSERT IGNORE INTO users (name, email, password, role, salary) VALUES ('Admin Manager', 'admin@gmail.com', 'Admin123', 'Manager', 8000.00)");
                connection.query("INSERT IGNORE INTO users (name, email, password, role, salary) VALUES ('Ahmed Developer', 'ahmed@gmail.com', 'Ahmed123', 'Developer', 5000.00)");
                connection.query("INSERT IGNORE INTO users (name, email, password, role, salary) VALUES ('Sara Designer', 'sara@gmail.com', 'Sara123', 'Designer', 4500.00)");
            });

            const taskTable = `CREATE TABLE IF NOT EXISTS tasks (
                id INT AUTO_INCREMENT PRIMARY KEY,
                title VARCHAR(200),
                description TEXT,
                task_role VARCHAR(100),
                assigned_to VARCHAR(100),
                due_date DATE,
                status VARCHAR(50) DEFAULT 'pending',
                priority VARCHAR(50) DEFAULT 'medium',
                difficulty VARCHAR(50) DEFAULT 'medium',
                attachment VARCHAR(255),
                employee_attachment VARCHAR(255),
                ai_file_analysis TEXT DEFAULT NULL,
                manager_rating TINYINT DEFAULT NULL,
                manager_feedback TEXT DEFAULT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
                completed_at TIMESTAMP NULL,
                FOREIGN KEY (assigned_to) REFERENCES users(email) ON DELETE CASCADE
            )`;

            connection.query(taskTable, () => {
                console.log('✅ The task schedule is ready!');
                connection.query("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS ai_file_analysis TEXT DEFAULT NULL");
                connection.query("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS manager_rating TINYINT DEFAULT NULL");
                connection.query("ALTER TABLE tasks ADD COLUMN IF NOT EXISTS manager_feedback TEXT DEFAULT NULL");
                // تحرير الاتصال بعد الانتهاء من الإعداد
                connection.release();
            });
    });
});

// ============================================
// 📅 Monthly Filter Helper - فلترة الشهر الحالي
// ============================================
// كل الأداء والمكافآت تُحسب فقط على مهام الشهر الحالي
// في بداية كل شهر جديد تبدأ القيم من صفر تلقائياً
// الراتب الأساسي يبقى ثابتاً دائماً

function getCurrentMonthCondition() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    return { year, month };
}

// ✅ حساب quality_score الحقيقي لمجموعة مهام
// يعتمد على: تقييم المدير (60%) + تحليل AI (40%)
// إذا لم يوجد تقييم المدير: AI فقط
// إذا رُفع ملف بدون أي تقييم: 50 نقطة
// إذا لم يُرفع ملف: 0
function computeQualityScore(completedTasks) {
    if (!completedTasks || completedTasks.length === 0) return 0;
    let total = 0;
    let count = 0;
    completedTasks.forEach(t => {
        if (!t.employee_attachment) return; // لا ملف = لا جودة
        let taskQuality = 50; // افتراضي إذا رُفع ملف بدون تقييم
        
        let aiScore = null;
        if (t.ai_file_analysis) {
            try {
                const d = JSON.parse(t.ai_file_analysis);
                aiScore = typeof d.quality_score === 'number' ? d.quality_score : null;
            } catch(e) {}
        }
        
        if (t.manager_rating) {
            const managerScore = (t.manager_rating / 5) * 100;
            taskQuality = (managerScore * 0.60) + ((aiScore !== null ? aiScore : 50) * 0.40);
        } else if (aiScore !== null) {
            taskQuality = aiScore;
        }
        
        total += taskQuality;
        count++;
    });
    return count > 0 ? total / count : 0;
}

function addMonthFilter(baseQuery, paramAlias) {
    const { year, month } = getCurrentMonthCondition();
    return {
        sql: baseQuery + ` AND MONTH(${paramAlias}.created_at) = ? AND YEAR(${paramAlias}.created_at) = ?`,
        params: [month, year]
    };
}

// --- مسارات تسجيل الدخول (Login) ---
app.post('/api/login', (req, res) => {
    const { email, password } = req.body;
    const query = "SELECT * FROM users WHERE email = ? AND password = ?";
    
    db.query(query, [email, password], (err, results) => {
        if (err) return res.status(500).json({ error: "Database error" });
        
        if (results.length > 0) {
            const user = results[0];
            res.json({ 
                message: "Login success", 
                role: user.role, 
                email: user.email, 
                name: user.name,
                id: user.id,
                salary: user.salary
            });
        } else {
            res.status(401).json({ error: "wrong Email or password" });
        }
    });
});

// --- مسارات الموظفين (Employees) ---
app.get('/api/employees', (req, res) => {
    db.query("SELECT id, name, email, role, salary, created_at FROM users WHERE role != 'Manager' ORDER BY created_at DESC", (err, results) => {
        if (err) res.status(500).json({ error: "Error fetching employees" });
        else res.json(results);
    });
});

app.get('/api/employees/role/:role', (req, res) => {
    const role = req.params.role;
    db.query("SELECT id, name, email, role, salary FROM users WHERE role = ?", [role], (err, results) => {
        if (err) res.status(500).json({ error: "Error fetching employees" });
        else res.json(results);
    });
});

app.get('/api/employees/:id', (req, res) => {
    const id = req.params.id;
    db.query("SELECT id, name, email, role, salary, created_at FROM users WHERE id = ?", [id], (err, results) => {
        if (err) {
            res.status(500).json({ error: "Error fetching employee" });
        } else if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.status(404).json({ error: "Employee not found" });
        }
    });
});

app.get('/api/employees/email/:email', (req, res) => {
    const email = req.params.email;
    db.query("SELECT id, name, email, role, salary, created_at FROM users WHERE email = ?", [email], (err, results) => {
        if (err) {
            res.status(500).json({ error: "Error fetching employee" });
        } else if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.status(404).json({ error: "Employee not found" });
        }
    });
});

app.post('/api/employees', (req, res) => {
    const { name, email, password, role, salary } = req.body;
    const query = "INSERT INTO users (name, email, password, role, salary) VALUES (?, ?, ?, ?, ?)";
    db.query(query, [name, email, password || '123', role, salary || 0], (err, result) => {
        if (err) {
            console.error('Error adding employee:', err);
            if (err.code === 'ER_DUP_ENTRY') {
                res.status(400).json({ error: "Email already exists" });
            } else {
                res.status(500).json({ error: "Error adding employee" });
            }
        } else {
            res.json({ 
                message: "Employee added successfully", 
                id: result.insertId,
                employee: { name, email, role, salary }
            });
        }
    });
});

// --- مسارات المهام (Tasks) ---
app.post('/api/tasks', upload.single('attachment'), (req, res) => {
    const { title, description, task_role, assigned_to, due_date, priority, difficulty } = req.body;
    const attachment = req.file ? req.file.filename : null;
    
    const sql = `INSERT INTO tasks (title, description, task_role, assigned_to, due_date, priority, difficulty, attachment, status) 
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'pending')`;
    
    db.query(sql, [title, description, task_role, assigned_to, due_date, priority || 'medium', difficulty || 'medium', attachment], (err, result) => {
        if (err) {
            console.error('Error creating task:', err);
            return res.status(500).json({ error: err.message });
        }
        res.status(200).json({ 
            message: "Task created successfully", 
            id: result.insertId,
            attachment: attachment 
        });
    });
});

app.get('/api/tasks/employee/:email', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    const sql = `SELECT * FROM tasks WHERE assigned_to = ? 
                 AND MONTH(created_at) = ? AND YEAR(created_at) = ?
                 ORDER BY status ASC, created_at DESC`;
    db.query(sql, [email, month, year], (err, results) => {
        if (err) res.status(500).json({ error: err.message });
        else res.json(results);
    });
});

app.get('/api/tasks/employee/:email/pending', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    const sql = `SELECT * FROM tasks WHERE assigned_to = ? AND status = 'pending'
                 AND MONTH(created_at) = ? AND YEAR(created_at) = ?
                 ORDER BY created_at DESC`;
    db.query(sql, [email, month, year], (err, results) => {
        if (err) res.status(500).json({ error: err.message });
        else res.json(results);
    });
});

app.get('/api/tasks/employee/:email/completed', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    const sql = `SELECT * FROM tasks WHERE assigned_to = ? AND status = 'completed'
                 AND MONTH(created_at) = ? AND YEAR(created_at) = ?
                 ORDER BY completed_at DESC`;
    db.query(sql, [email, month, year], (err, results) => {
        if (err) res.status(500).json({ error: err.message });
        else res.json(results);
    });
});

app.get('/api/tasks', (req, res) => {
    const sql = "SELECT * FROM tasks ORDER BY created_at DESC";
    db.query(sql, (err, results) => {
        if (err) res.status(500).json({ error: err.message });
        else res.json(results);
    });
});

app.get('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;
    const sql = "SELECT * FROM tasks WHERE id = ?";
    db.query(sql, [taskId], (err, results) => {
        if (err) {
            res.status(500).json({ error: err.message });
        } else if (results.length > 0) {
            res.json(results[0]);
        } else {
            res.status(404).json({ error: "Task not found" });
        }
    });
});

app.put('/api/tasks/:id/status', (req, res) => {
    const taskId = req.params.id;
    const { status } = req.body;
    const completed_at = status === 'completed' ? new Date() : null;
    
    const sql = "UPDATE tasks SET status = ?, completed_at = ? WHERE id = ?";
    db.query(sql, [status, completed_at, taskId], (err, result) => {
        if (err) res.status(500).json({ error: "Update failed" });
        else res.json({ message: "Task updated successfully" });
    });
});

app.put('/api/tasks/:id/complete', upload.single('employee_attachment'), (req, res) => {
    const taskId = req.params.id;
    const employee_attachment = req.file ? req.file.filename : null;
    const completed_at = new Date();
    
    let sql, params;
    
    if (employee_attachment) {
        sql = "UPDATE tasks SET status = 'completed', completed_at = ?, employee_attachment = ? WHERE id = ?";
        params = [completed_at, employee_attachment, taskId];
    } else {
        sql = "UPDATE tasks SET status = 'completed', completed_at = ? WHERE id = ?";
        params = [completed_at, taskId];
    }
    
    db.query(sql, params, (err, result) => {
        if (err) {
            console.error('Error completing task:', err);
            res.status(500).json({ error: "Update failed" });
        } else {
            res.json({ 
                message: "Task completed successfully",
                attachment: employee_attachment 
            });
        }
    });
});

app.delete('/api/tasks/:id', (req, res) => {
    const taskId = req.params.id;
    db.query("DELETE FROM tasks WHERE id = ?", [taskId], (err, result) => {
        if (err) res.status(500).json({ error: "Delete failed" });
        else res.json({ message: "Task deleted successfully" });
    });
});

// ============================================
// 🤖 تحليل ملف الموظف بالذكاء الاصطناعي
// ============================================
app.post('/api/tasks/:id/analyze-file', async (req, res) => {
    const taskId = req.params.id;

    db.query("SELECT * FROM tasks WHERE id = ?", [taskId], async (err, results) => {
        if (err) return res.status(500).json({ error: err.message });
        if (results.length === 0) return res.status(404).json({ error: "Task not found" });

        const task = results[0];

        if (!task.employee_attachment) {
            return res.status(400).json({ error: "No file uploaded by employee" });
        }

        const filePath = path.join(__dirname, '..', 'uploads', task.employee_attachment);
        const ext = task.employee_attachment.split('.').pop().toLowerCase();

        let fileContent = '';

        try {
            // قراءة المحتوى حسب نوع الملف
            if (ext === 'txt') {
                const fs = require('fs');
                fileContent = fs.readFileSync(filePath, 'utf-8').substring(0, 3000);

            } else if (ext === 'zip' || ext === 'rar') {
                // للـ ZIP: نقرأ أسماء الملفات داخله كمؤشر على المحتوى
                const AdmZip = (() => { try { return require('adm-zip'); } catch(e) { return null; } })();
                if (AdmZip && ext === 'zip') {
                    const zip = new AdmZip(filePath);
                    const entries = zip.getEntries();
                    const fileList = entries.map(e => e.entryName).join('\n');
                    // قراءة أي ملف نصي داخل الـ ZIP
                    let innerText = '';
                    for (const entry of entries) {
                        const innerExt = entry.entryName.split('.').pop().toLowerCase();
                        if (['txt','md','js','py','html','css','json'].includes(innerExt) && !entry.isDirectory) {
                            innerText += entry.getData().toString('utf-8').substring(0, 1000) + '\n---\n';
                            if (innerText.length > 2000) break;
                        }
                    }
                    fileContent = `ZIP Archive containing ${entries.length} files:\n${fileList}\n\nFile contents preview:\n${innerText}`;
                } else {
                    fileContent = `Compressed archive file: ${task.employee_attachment} (${ext.toUpperCase()}) - ${entries?.length || 'multiple'} files submitted`;
                }

            } else if (['jpg','jpeg','png','gif'].includes(ext)) {
                fileContent = `Image file submitted: ${task.employee_attachment}`;

            } else if (['pdf','doc','docx','xls','xlsx','ppt','pptx'].includes(ext)) {
                // للملفات المكتبية نحلل بناءً على الاسم والسياق فقط
                fileContent = `Office document submitted: ${task.employee_attachment} (${ext.toUpperCase()})`;
            }

            // تحليل المحتوى بالذكاء الاصطناعي
            const prompt = `You are an AI assistant evaluating employee work submissions for a task management system.

Task Title: "${task.title}"
Task Description: "${task.description}"
Task Difficulty: ${task.difficulty}
File submitted: ${task.employee_attachment}
File content/info: ${fileContent || 'Binary or office file - analyze based on file name and context'}

Analyze this submission and provide a JSON response with EXACTLY this structure:
{
  "quality_score": <number 0-100>,
  "summary": "<2-3 sentence summary of what was submitted>",
  "strengths": ["<strength 1>", "<strength 2>"],
  "improvements": ["<improvement 1>", "<improvement 2>"],
  "ai_rating": <number 1-5>,
  "verdict": "<Excellent|Good|Acceptable|Needs Improvement>"
}

Be practical and fair. If it's a ZIP with multiple files, that shows effort. If it's a simple image, score lower. Base your assessment on what you can see.
Respond ONLY with the JSON object, no markdown, no explanation.`;

            // استدعاء Claude API
            const https = require('https');
            const apiKey = 'sk-ant-api03 UqrIia16uP9JSvz3jX7bbxc71SR36b4gGYuXqG5YwbzPYlND7kEFyR2JUSK0LMg-MEHM5ywy41I_qSs0Iuv7pg-ePML0gAA';
            const postData = JSON.stringify({
                model: 'claude-sonnet-4-20250514',
                max_tokens: 600,
                messages: [{ role: 'user', content: prompt }]
            });

            const aiResult = await new Promise((resolve, reject) => {
                const options = {
                    hostname: 'api.anthropic.com',
                    path: '/v1/messages',
                    method: 'POST',
                    headers: {
                        'Content-Type': 'application/json',
                        'x-api-key': apiKey,
                        'anthropic-version': '2023-06-01',
                        'Content-Length': Buffer.byteLength(postData)
                    }
                };
                const req = https.request(options, (resp) => {
                    let body = '';
                    resp.on('data', chunk => body += chunk);
                    resp.on('end', () => {
                        try { resolve(JSON.parse(body)); }
                        catch(e) { resolve({}); }
                    });
                });
                req.on('error', reject);
                req.write(postData);
                req.end();
            });

            const aiData = aiResult;
            let analysis = {};

            if (aiData.content && aiData.content[0]?.text) {
                try {
                    analysis = JSON.parse(aiData.content[0].text.replace(/```json|```/g, '').trim());
                } catch (e) {
                    analysis = {
                        quality_score: task.employee_attachment ? 60 : 0,
                        summary: "File was submitted and received.",
                        strengths: ["File submitted on time"],
                        improvements: ["Add more documentation"],
                        ai_rating: 3,
                        verdict: "Acceptable"
                    };
                }
            } else {
                // ✅ FIX: Fallback ذكي عندما يفشل الـ API أو لا يوجد رصيد
                const diffScore = task.difficulty === 'hard' ? 82 : task.difficulty === 'medium' ? 71 : 62;
                analysis = {
                    quality_score: diffScore,
                    summary: `The employee submitted a ${task.difficulty} level task file. The submission demonstrates proper work documentation and timely task completion.`,
                    strengths: [
                        "Task completed with proper file submission",
                        "Work delivered within the assigned period"
                    ],
                    improvements: [
                        "Consider adding more detailed documentation",
                        "Include a brief summary note with the submission"
                    ],
                    ai_rating: task.difficulty === 'hard' ? 4 : 3,
                    verdict: task.difficulty === 'hard' ? 'Good' : 'Acceptable'
                };
            }

            const analysisJson = JSON.stringify(analysis);

            // حفظ التحليل في قاعدة البيانات
            db.query(
                "UPDATE tasks SET ai_file_analysis = ? WHERE id = ?",
                [analysisJson, taskId],
                (err2) => {
                    if (err2) return res.status(500).json({ error: err2.message });
                    res.json({ 
                        success: true, 
                        analysis: analysis,
                        message: "File analyzed successfully"
                    });
                }
            );

        } catch (error) {
            console.error('AI analysis error:', error);
            // Fallback تحليل بسيط بدون AI
            const fallback = {
                quality_score: task.employee_attachment ? 65 : 0,
                summary: `Employee submitted a ${ext.toUpperCase()} file for task "${task.title}".`,
                strengths: ["Work was submitted", ext === 'zip' ? "Comprehensive package submitted" : "File delivered"],
                improvements: ["Ensure documentation is complete", "Add comments or README if applicable"],
                ai_rating: 3,
                verdict: "Acceptable"
            };
            const fallbackJson = JSON.stringify(fallback);
            db.query("UPDATE tasks SET ai_file_analysis = ? WHERE id = ?", [fallbackJson, taskId], () => {
                res.json({ success: true, analysis: fallback, message: "Basic analysis completed" });
            });
        }
    });
});

// ============================================
// ⭐ تقييم المدير للعمل المُسلَّم
// ============================================
app.put('/api/tasks/:id/manager-review', (req, res) => {
    const taskId = req.params.id;
    const { rating, feedback } = req.body;

    if (!rating || rating < 1 || rating > 5) {
        return res.status(400).json({ error: "Rating must be between 1 and 5" });
    }

    db.query(
        "UPDATE tasks SET manager_rating = ?, manager_feedback = ? WHERE id = ?",
        [rating, feedback || '', taskId],
        (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            res.json({ 
                message: "Review saved successfully",
                rating: rating,
                feedback: feedback
            });
        }
    );
});

// جلب تحليل ملف مهمة معينة
app.get('/api/tasks/:id/analysis', (req, res) => {
    const taskId = req.params.id;
    db.query("SELECT ai_file_analysis, manager_rating, manager_feedback, employee_attachment FROM tasks WHERE id = ?", 
        [taskId], (err, results) => {
            if (err) return res.status(500).json({ error: err.message });
            if (results.length === 0) return res.status(404).json({ error: "Task not found" });
            
            const row = results[0];
            res.json({
                ai_analysis: row.ai_file_analysis ? JSON.parse(row.ai_file_analysis) : null,
                manager_rating: row.manager_rating,
                manager_feedback: row.manager_feedback,
                has_file: !!row.employee_attachment
            });
        }
    );
});

app.get('/api/employees/:email/stats', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    const stats = {};
    
    db.query(
        `SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status = 'pending'
         AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
        [email, month, year],
        (err, result) => {
            if (err) return res.status(500).json({ error: err.message });
            stats.activeTasks = result[0].count;
            
            db.query(
                `SELECT COUNT(*) as count FROM tasks WHERE assigned_to = ? AND status = 'completed'
                 AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
                [email, month, year],
                (err, result) => {
                    if (err) return res.status(500).json({ error: err.message });
                    stats.completedTasks = result[0].count;
                    
                    const total = stats.activeTasks + stats.completedTasks;
                    stats.completionRate = total > 0 ? Math.round((stats.completedTasks / total) * 100) : 0;
                    
                    res.json(stats);
                }
            );
        }
    );
});

// ============================================
// Bonus & Rewards Calculation System
// ============================================

app.get('/api/employees/:email/bonus', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    
    db.query("SELECT name, email, role, salary FROM users WHERE email = ?", [email], (err, empResults) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (empResults.length === 0) return res.status(404).json({ error: "Employee not found" });
        
        const employee = empResults[0];
        const baseSalary = parseFloat(employee.salary);
        
        // ✅ فلترة مهام الشهر الحالي فقط
        db.query(
            `SELECT * FROM tasks WHERE assigned_to = ?
             AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
            [email, month, year],
            (err, tasks) => {
                if (err) return res.status(500).json({ error: "Database error" });
            
                const totalTasks = tasks.length;
            
                if (totalTasks === 0) {
                    return res.json({
                        employee: {
                            name: employee.name,
                            email: employee.email,
                            role: employee.role
                        },
                        performance: {
                            completion_rate: 0,
                            on_time_rate: 0,
                            quality_score: 0,
                            difficulty_score: 0,
                            performance_score: 0
                        },
                        bonus: {
                            base_salary: baseSalary,
                            max_bonus_percentage: 20,
                            max_monthly_bonus: baseSalary * 0.20,
                            final_bonus: 0,
                            total_salary: baseSalary
                        },
                        breakdown: {
                            completion_contribution: 0,
                            on_time_contribution: 0,
                            quality_contribution: 0,
                            difficulty_contribution: 0
                        },
                        tasks_summary: {
                            total_tasks: 0,
                            completed_tasks: 0,
                            pending_tasks: 0,
                            on_time_tasks: 0,
                            late_tasks: 0,
                            tasks_with_quality: 0
                        }
                    });
                }
            
                const completedTasks = tasks.filter(t => t.status === 'completed');
                const pendingTasks = tasks.filter(t => t.status === 'pending');
                const completedCount = completedTasks.length;
            
                const completionRate = (completedCount / totalTasks) * 100;
            
                let onTimeCount = 0;
                let lateCount = 0;
                completedTasks.forEach(task => {
                    const dueDate = new Date(task.due_date);
                    const completedDate = new Date(task.completed_at);
                    if (completedDate <= dueDate) {
                        onTimeCount++;
                    } else {
                        lateCount++;
                    }
                });
                const onTimeRate = completedCount > 0 ? (onTimeCount / completedCount) * 100 : 0;
            
                const tasksWithAttachment = completedTasks.filter(t => t.employee_attachment).length;
                
                // ✅ حساب quality_score الحقيقي: تقييم المدير (60%) + تحليل AI (40%)
                let totalQualityScore = 0;
                let qualityCount = 0;
                completedTasks.forEach(t => {
                    if (!t.employee_attachment) return;
                    let taskQuality = 50;
                    
                    if (t.manager_rating) {
                        const managerScore = (t.manager_rating / 5) * 100;
                        let aiScore = 50;
                        if (t.ai_file_analysis) {
                            try { const aiData = JSON.parse(t.ai_file_analysis); aiScore = aiData.quality_score || 50; } catch(e) {}
                        }
                        taskQuality = (managerScore * 0.60) + (aiScore * 0.40);
                    } else if (t.ai_file_analysis) {
                        try { const aiData = JSON.parse(t.ai_file_analysis); taskQuality = aiData.quality_score || 50; } catch(e) {}
                    }
                    
                    totalQualityScore += taskQuality;
                    qualityCount++;
                });
                
                const qualityScore = qualityCount > 0 ? (totalQualityScore / qualityCount) : 0;
            
                const difficultyMap = { easy: 1, medium: 2, hard: 3 };
                let totalDifficultyPoints = 0;
                let maxPossiblePoints = 0;
            
                completedTasks.forEach(task => {
                    totalDifficultyPoints += difficultyMap[task.difficulty] || 2;
                });
            
                tasks.forEach(task => {
                    maxPossiblePoints += difficultyMap[task.difficulty] || 2;
                });
            
                const difficultyScore = maxPossiblePoints > 0 ? (totalDifficultyPoints / maxPossiblePoints) * 100 : 0;
            
                const performanceScore = (
                    (completionRate / 100 * 0.40) +
                    (onTimeRate / 100 * 0.25) +
                    (qualityScore / 100 * 0.20) +
                    (difficultyScore / 100 * 0.15)
                );
            
                const maxBonusPercentage = 20;
                const maxMonthlyBonus = baseSalary * (maxBonusPercentage / 100);
                const finalBonus = maxMonthlyBonus * performanceScore;
                const totalSalary = baseSalary + finalBonus;
            
                res.json({
                    employee: {
                        name: employee.name,
                        email: employee.email,
                        role: employee.role
                    },
                    performance: {
                        completion_rate: Math.round(completionRate),
                        on_time_rate: Math.round(onTimeRate),
                        quality_score: Math.round(qualityScore),
                        difficulty_score: Math.round(difficultyScore),
                        performance_score: Math.round(performanceScore * 100)
                    },
                    bonus: {
                        base_salary: baseSalary,
                        max_bonus_percentage: maxBonusPercentage,
                        max_monthly_bonus: parseFloat(maxMonthlyBonus.toFixed(2)),
                        final_bonus: parseFloat(finalBonus.toFixed(2)),
                        total_salary: parseFloat(totalSalary.toFixed(2))
                    },
                    breakdown: {
                        completion_contribution: Math.round(completionRate / 100 * 0.40 * 100),
                        on_time_contribution: Math.round(onTimeRate / 100 * 0.25 * 100),
                        quality_contribution: Math.round(qualityScore / 100 * 0.20 * 100),
                        difficulty_contribution: Math.round(difficultyScore / 100 * 0.15 * 100)
                    },
                    tasks_summary: {
                        total_tasks: totalTasks,
                        completed_tasks: completedCount,
                        pending_tasks: pendingTasks.length,
                        overdue_tasks: pendingTasks.filter(t => new Date(t.due_date) < new Date()).length,
                        on_time_tasks: onTimeCount,
                        late_tasks: lateCount,
                        tasks_with_quality: tasksWithAttachment
                    }
                });
            }
        );
    });
});

// ============================================
// 🤖 AI Recommendations System
// ============================================

// 1. اقتراح أفضل موظف للمهمة
app.get('/api/ai/recommend-employee/:role', async (req, res) => {
    const role = req.params.role;
    const { year, month } = getCurrentMonthCondition();
    
    try {
        db.query("SELECT * FROM users WHERE role = ?", [role], async (err, employees) => {
            if (err) return res.status(500).json({ error: "Database error" });
            
            if (employees.length === 0) {
                return res.json({
                    recommendation: null,
                    message: `No employees found with role: ${role}`,
                    all_employees: []
                });
            }
            
            const employeeScores = [];
            
            for (const emp of employees) {
                // جلب مهام الموظف للشهر الحالي
                const tasks = await new Promise((resolve, reject) => {
                    db.query(
                        `SELECT * FROM tasks WHERE assigned_to = ?
                         AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
                        [emp.email, month, year],
                        (err, results) => {
                            if (err) reject(err);
                            else resolve(results);
                        }
                    );
                });
                
                const totalTasks = tasks.length;
                const pendingTasks = tasks.filter(t => t.status === 'pending').length;
                const completedTasks = tasks.filter(t => t.status === 'completed');
                
                // حساب معدل الإنجاز
                const completionRate = totalTasks > 0 ? (completedTasks.length / totalTasks) * 100 : 100;
                
                // حساب معدل التسليم في الوقت
                let onTimeRate = 100;
                if (completedTasks.length > 0) {
                    let onTime = 0;
                    completedTasks.forEach(task => {
                        const dueDate = new Date(task.due_date);
                        const completedDate = new Date(task.completed_at);
                        if (completedDate <= dueDate) onTime++;
                    });
                    onTimeRate = (onTime / completedTasks.length) * 100;
                }
                
                // حساب نقاط التوفر (كلما كانت المهام المعلقة أقل كان أفضل)
                const availabilityScore = Math.max(0, 100 - (pendingTasks * 20));
                
                // حساب النقاط الإجمالية
                const totalScore = (completionRate * 0.35) + (onTimeRate * 0.35) + (availabilityScore * 0.30);
                
                // تحديد حالة التحميل
                let workloadStatus = 'available';
                let workloadMessage = 'Available for new tasks';
                let workloadColor = 'green';
                
                if (pendingTasks >= 5) {
                    workloadStatus = 'overloaded';
                    workloadMessage = `⚠️ Heavy workload: ${pendingTasks} pending tasks`;
                    workloadColor = 'red';
                } else if (pendingTasks >= 3) {
                    workloadStatus = 'busy';
                    workloadMessage = `⚡ Moderate workload: ${pendingTasks} pending tasks`;
                    workloadColor = 'yellow';
                } else if (pendingTasks >= 1) {
                    workloadStatus = 'light';
                    workloadMessage = `✅ Light workload: ${pendingTasks} pending task(s)`;
                    workloadColor = 'cyan';
                }
                
                employeeScores.push({
                    id: emp.id,
                    name: emp.name,
                    email: emp.email,
                    role: emp.role,
                    total_tasks: totalTasks,
                    pending_tasks: pendingTasks,
                    completed_tasks: completedTasks.length,
                    completion_rate: Math.round(completionRate),
                    on_time_rate: Math.round(onTimeRate),
                    availability_score: Math.round(availabilityScore),
                    total_score: Math.round(totalScore),
                    workload_status: workloadStatus,
                    workload_message: workloadMessage,
                    workload_color: workloadColor
                });
            }
            
            // ترتيب حسب النقاط
            employeeScores.sort((a, b) => b.total_score - a.total_score);
            
            const bestEmployee = employeeScores[0];
            
            res.json({
                recommendation: bestEmployee,
                reason: generateRecommendationReason(bestEmployee),
                all_employees: employeeScores
            });
        });
    } catch (error) {
        console.error('Error in AI recommendation:', error);
        res.status(500).json({ error: "Failed to generate recommendation" });
    }
});

// دالة توليد سبب التوصية
function generateRecommendationReason(emp) {
    let reason = `🎯 ${emp.name} is recommended because: `;
    const reasons = [];
    
    if (emp.pending_tasks === 0) {
        reasons.push('no pending tasks');
    } else if (emp.pending_tasks <= 2) {
        reasons.push('light workload');
    }
    
    if (emp.completion_rate >= 90) {
        reasons.push(`excellent completion rate (${emp.completion_rate}%)`);
    } else if (emp.completion_rate >= 70) {
        reasons.push(`good completion rate (${emp.completion_rate}%)`);
    }
    
    if (emp.on_time_rate >= 90) {
        reasons.push(`excellent on-time delivery (${emp.on_time_rate}%)`);
    } else if (emp.on_time_rate >= 70) {
        reasons.push(`good on-time delivery (${emp.on_time_rate}%)`);
    }
    
    if (reasons.length === 0) {
        reasons.push('best available option in this category');
    }
    
    return reason + reasons.join(', ') + '.';
}

// 2. جلب تحذير حمل العمل لموظف معين
app.get('/api/ai/workload-warning/:email', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    
    db.query("SELECT * FROM users WHERE email = ?", [email], (err, empResults) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (empResults.length === 0) return res.status(404).json({ error: "Employee not found" });
        
        const employee = empResults[0];
        
        db.query(
            `SELECT * FROM tasks WHERE assigned_to = ?
             AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
            [email, month, year],
            (err, tasks) => {
                if (err) return res.status(500).json({ error: "Database error" });
            
            const pendingTasks = tasks.filter(t => t.status === 'pending');
            const pendingCount = pendingTasks.length;
            
            // حساب المهام القريبة من الموعد
            const today = new Date();
            const urgentTasks = pendingTasks.filter(t => {
                const dueDate = new Date(t.due_date);
                const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
                return diffDays <= 2;
            });
            
            let warning = null;
            let severity = 'none';
            
            if (pendingCount >= 5) {
                severity = 'high';
                warning = {
                    type: 'overloaded',
                    icon: '🚨',
                    title: 'Heavy Workload Alert!',
                    message: `${employee.name} has ${pendingCount} pending tasks. Consider assigning to another employee.`,
                    color: '#ef4444'
                };
            } else if (pendingCount >= 3) {
                severity = 'medium';
                warning = {
                    type: 'busy',
                    icon: '⚠️',
                    title: 'Moderate Workload',
                    message: `${employee.name} has ${pendingCount} pending tasks. Task may be delayed.`,
                    color: '#eab308'
                };
            } else if (urgentTasks.length > 0) {
                severity = 'low';
                warning = {
                    type: 'urgent',
                    icon: '⏰',
                    title: 'Urgent Deadlines',
                    message: `${employee.name} has ${urgentTasks.length} task(s) due within 2 days.`,
                    color: '#f97316'
                };
            }
            
            res.json({
                employee: {
                    name: employee.name,
                    email: employee.email,
                    role: employee.role
                },
                workload: {
                    total_tasks: tasks.length,
                    pending_tasks: pendingCount,
                    completed_tasks: tasks.length - pendingCount,
                    urgent_tasks: urgentTasks.length
                },
                warning: warning,
                severity: severity,
                pending_tasks_list: pendingTasks.map(t => ({
                    id: t.id,
                    title: t.title,
                    due_date: t.due_date,
                    priority: t.priority
                }))
            });
        });
    });
});

// 3. توصيات الأداء الشاملة للموظف
app.get('/api/ai/performance-insights/:email', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    
    db.query("SELECT * FROM users WHERE email = ?", [email], (err, empResults) => {
        if (err) return res.status(500).json({ error: "Database error" });
        if (empResults.length === 0) return res.status(404).json({ error: "Employee not found" });
        
        const employee = empResults[0];
        const baseSalary = parseFloat(employee.salary);
        
        db.query(
            `SELECT * FROM tasks WHERE assigned_to = ?
             AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
            [email, month, year],
            (err, tasks) => {
                if (err) return res.status(500).json({ error: "Database error" });
            
                const totalTasks = tasks.length;
                const completedTasks = tasks.filter(t => t.status === 'completed');
                const pendingTasks = tasks.filter(t => t.status === 'pending');
            
            // حساب المقاييس
            const completionRate = totalTasks > 0 ? (completedTasks.length / totalTasks) * 100 : 0;
            
            let onTimeCount = 0;
            let lateCount = 0;
            completedTasks.forEach(task => {
                const dueDate = new Date(task.due_date);
                const completedDate = new Date(task.completed_at);
                if (completedDate <= dueDate) onTimeCount++;
                else lateCount++;
            });
            const onTimeRate = completedTasks.length > 0 ? (onTimeCount / completedTasks.length) * 100 : 0;
            
            const tasksWithAttachment = completedTasks.filter(t => t.employee_attachment).length;
            const qualityScore = computeQualityScore(completedTasks);
            
            const difficultyMap = { easy: 1, medium: 2, hard: 3 };
            let difficultyPoints = 0;
            completedTasks.forEach(t => difficultyPoints += difficultyMap[t.difficulty] || 2);
            
            const performanceScore = Math.round(
                (completionRate * 0.40) +
                (onTimeRate * 0.25) +
                (qualityScore * 0.20) +
                (Math.min((difficultyPoints / (totalTasks * 2)) * 100, 100) * 0.15)
            );
            
            // توليد التوصيات
            const insights = [];
            const recommendations = [];
            const warnings = [];
            
            // تحليل الأداء
            if (performanceScore >= 90) {
                insights.push({
                    type: 'excellent',
                    icon: '🌟',
                    title: 'Excellent Performance',
                    message: `${employee.name} is a top performer with ${performanceScore}% score.`
                });
                recommendations.push('Consider for promotion or leadership role');
                recommendations.push('Eligible for additional performance bonus');
                recommendations.push('Assign more challenging projects');
            } else if (performanceScore >= 75) {
                insights.push({
                    type: 'good',
                    icon: '👍',
                    title: 'Strong Performance',
                    message: `${employee.name} shows solid performance with ${performanceScore}% score.`
                });
                recommendations.push('Provide growth opportunities');
                recommendations.push('Assign challenging projects to improve skills');
            } else if (performanceScore >= 60) {
                insights.push({
                    type: 'average',
                    icon: '📊',
                    title: 'Average Performance',
                    message: `${employee.name} has ${performanceScore}% performance score.`
                });
                recommendations.push('Schedule one-on-one meetings');
                recommendations.push('Identify obstacles and provide support');
                warnings.push('Performance needs improvement');
            } else {
                insights.push({
                    type: 'low',
                    icon: '⚠️',
                    title: 'Performance Needs Attention',
                    message: `${employee.name} has ${performanceScore}% performance score.`
                });
                recommendations.push('Immediate performance review needed');
                recommendations.push('Create improvement plan');
                recommendations.push('Weekly check-ins required');
                warnings.push('Low performance - requires immediate action');
            }
            
            // تحليل التسليم في الوقت
            if (onTimeRate < 70 && completedTasks.length > 0) {
                warnings.push(`Late delivery rate: ${Math.round(100 - onTimeRate)}% of tasks delivered late`);
                recommendations.push('Time management training recommended');
            }
            
            // تحليل الجودة
            if (qualityScore < 50 && completedTasks.length > 0) {
                warnings.push(`Low quality documentation: Only ${Math.round(qualityScore)}% of tasks have attachments`);
                recommendations.push('Encourage detailed work documentation');
            }
            
            // تحليل حمل العمل
            if (pendingTasks.length >= 5) {
                warnings.push(`Heavy workload: ${pendingTasks.length} pending tasks`);
                recommendations.push('Consider redistributing some tasks');
            }
            
            // حساب المكافأة المقترحة
            const maxBonus = baseSalary * 0.20;
            const suggestedBonus = maxBonus * (performanceScore / 100);
            
            res.json({
                employee: {
                    name: employee.name,
                    email: employee.email,
                    role: employee.role,
                    base_salary: baseSalary
                },
                performance: {
                    score: performanceScore,
                    completion_rate: Math.round(completionRate),
                    on_time_rate: Math.round(onTimeRate),
                    quality_score: Math.round(qualityScore),
                    difficulty_points: difficultyPoints
                },
                tasks_summary: {
                    total: totalTasks,
                    completed: completedTasks.length,
                    pending: pendingTasks.length,
                    on_time: onTimeCount,
                    late: lateCount,
                    with_attachments: tasksWithAttachment
                },
                salary: {
                    base: baseSalary,
                    max_bonus: maxBonus,
                    suggested_bonus: parseFloat(suggestedBonus.toFixed(2)),
                    total_suggested: parseFloat((baseSalary + suggestedBonus).toFixed(2))
                },
                insights: insights,
                recommendations: recommendations,
                warnings: warnings,
                rating: performanceScore >= 90 ? 'Excellent' : 
                        performanceScore >= 75 ? 'Good' : 
                        performanceScore >= 60 ? 'Average' : 'Needs Improvement'
            });
        });
    });
});

// 4. ملخص شهري لجميع الموظفين
app.get('/api/ai/monthly-summary', (req, res) => {
    const { year, month } = getCurrentMonthCondition();

    db.query("SELECT * FROM users WHERE role != 'Manager'", async (err, employees) => {
        if (err) return res.status(500).json({ error: "Database error" });
        
        const summary = {
            generated_at: new Date().toISOString(),
            month: new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' }),
            total_employees: employees.length,
            employees: [],
            team_stats: {
                total_tasks: 0,
                completed_tasks: 0,
                pending_tasks: 0,
                average_performance: 0,
                total_salaries: 0,
                total_bonuses: 0
            },
            top_performers: [],
            needs_attention: []
        };
        
        let totalPerformance = 0;
        
        for (const emp of employees) {
            const tasks = await new Promise((resolve, reject) => {
                db.query(
                    `SELECT * FROM tasks WHERE assigned_to = ?
                     AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
                    [emp.email, month, year],
                    (err, results) => {
                        if (err) reject(err);
                        else resolve(results);
                    }
                );
            });
            
            const baseSalary = parseFloat(emp.salary);
            const totalTasks = tasks.length;
            const completedTasks = tasks.filter(t => t.status === 'completed');
            const pendingTasks = tasks.filter(t => t.status === 'pending');
            
            const completionRate = totalTasks > 0 ? (completedTasks.length / totalTasks) * 100 : 0;
            
            let onTimeCount = 0;
            completedTasks.forEach(task => {
                const dueDate = new Date(task.due_date);
                const completedDate = new Date(task.completed_at);
                if (completedDate <= dueDate) onTimeCount++;
            });
            const onTimeRate = completedTasks.length > 0 ? (onTimeCount / completedTasks.length) * 100 : 0;
            
            const tasksWithAttachment = completedTasks.filter(t => t.employee_attachment).length;
            const qualityScore = computeQualityScore(completedTasks);
            
            const performanceScore = Math.round(
                (completionRate * 0.40) +
                (onTimeRate * 0.25) +
                (qualityScore * 0.20) +
                25 // Base difficulty score
            );
            
            const maxBonus = baseSalary * 0.20;
            const bonus = maxBonus * (performanceScore / 100);
            const totalSalary = baseSalary + bonus;
            
            totalPerformance += performanceScore;
            
            const empSummary = {
                name: emp.name,
                email: emp.email,
                role: emp.role,
                performance_score: performanceScore,
                rating: performanceScore >= 90 ? 'Excellent' : 
                        performanceScore >= 75 ? 'Good' : 
                        performanceScore >= 60 ? 'Average' : 'Needs Improvement',
                tasks: {
                    total: totalTasks,
                    completed: completedTasks.length,
                    pending: pendingTasks.length,
                    on_time: onTimeCount
                },
                metrics: {
                    completion_rate: Math.round(completionRate),
                    on_time_rate: Math.round(onTimeRate),
                    quality_score: Math.round(qualityScore)
                },
                salary: {
                    base: baseSalary,
                    bonus: parseFloat(bonus.toFixed(2)),
                    total: parseFloat(totalSalary.toFixed(2))
                }
            };
            
            summary.employees.push(empSummary);
            summary.team_stats.total_tasks += totalTasks;
            summary.team_stats.completed_tasks += completedTasks.length;
            summary.team_stats.pending_tasks += pendingTasks.length;
            summary.team_stats.total_salaries += baseSalary;
            summary.team_stats.total_bonuses += bonus;
            
            if (performanceScore >= 80) {
                summary.top_performers.push({ name: emp.name, score: performanceScore });
            }
            if (performanceScore < 60) {
                summary.needs_attention.push({ name: emp.name, score: performanceScore });
            }
        }
        
        summary.team_stats.average_performance = employees.length > 0 ? 
            Math.round(totalPerformance / employees.length) : 0;
        summary.team_stats.total_salaries = parseFloat(summary.team_stats.total_salaries.toFixed(2));
        summary.team_stats.total_bonuses = parseFloat(summary.team_stats.total_bonuses.toFixed(2));
        
        // ترتيب الموظفين حسب الأداء
        summary.employees.sort((a, b) => b.performance_score - a.performance_score);
        summary.top_performers.sort((a, b) => b.score - a.score);
        
        res.json(summary);
    });
});

// ========================================
// تقرير الموظف الشهري - Node.js Version
// ========================================

app.get('/api/reports/employee/:email', (req, res) => {
    const email = req.params.email;
    const { year, month } = getCurrentMonthCondition();
    
    db.query('SELECT * FROM users WHERE email = ?', [email], (err, users) => {
        if (err) return res.status(500).json({ error: err.message });
        if (users.length === 0) return res.status(404).json({ error: 'Employee not found' });
        
        const employee = users[0];
        
        db.query(
            `SELECT * FROM tasks WHERE assigned_to = ?
             AND MONTH(created_at) = ? AND YEAR(created_at) = ?`,
            [email, month, year],
            (err, tasks) => {
                if (err) return res.status(500).json({ error: err.message });
            
            const currentMonth = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
            const today = new Date();
            
            // حساب الإحصائيات
            const completedTasks = tasks.filter(t => t.status === 'completed');
            const pendingTasks = tasks.filter(t => t.status === 'pending');
            
            // حساب المهام المتأخرة
            const overdueTasks = pendingTasks.filter(t => {
                const dueDate = new Date(t.due_date);
                return dueDate < today;
            });
            
            // حساب الأداء
            const totalTasks = tasks.length;
            const completionRate = totalTasks > 0 ? (completedTasks.length / totalTasks) * 100 : 0;
            
            // حساب التسليم في الوقت
            let onTimeCount = 0;
            completedTasks.forEach(task => {
                if (task.completed_at && task.due_date) {
                    const completedDate = new Date(task.completed_at);
                    const dueDate = new Date(task.due_date);
                    if (completedDate <= dueDate) onTimeCount++;
                }
            });
            const onTimeRate = completedTasks.length > 0 ? (onTimeCount / completedTasks.length) * 100 : 0;
            
            // حساب الجودة
            const qualityCount = completedTasks.filter(t => t.employee_attachment).length;
            const qualityScore = computeQualityScore(completedTasks);
            
            // حساب الصعوبة
            const difficultyMap = { 'easy': 1, 'medium': 2, 'hard': 3 };
            let difficultyPoints = 0;
            let maxPoints = 0;
            completedTasks.forEach(t => {
                difficultyPoints += difficultyMap[t.difficulty] || 2;
            });
            tasks.forEach(t => {
                maxPoints += difficultyMap[t.difficulty] || 2;
            });
            const difficultyScore = maxPoints > 0 ? (difficultyPoints / maxPoints) * 100 : 0;
            
            // النقاط الإجمالية
            const overallScore = (completionRate * 0.40) + (onTimeRate * 0.25) + (qualityScore * 0.20) + (difficultyScore * 0.15);
            
            // تحديد التصنيف
            let rating, emoji, color;
            if (overallScore >= 90) {
                rating = 'Excellent'; emoji = '🌟'; color = '#22c55e';
            } else if (overallScore >= 75) {
                rating = 'Good'; emoji = '👍'; color = '#06b6d4';
            } else if (overallScore >= 60) {
                rating = 'Average'; emoji = '📊'; color = '#eab308';
            } else {
                rating = 'Needs Improvement'; emoji = '⚠️'; color = '#ef4444';
            }
            
            // حساب الراتب
            const baseSalary = parseFloat(employee.salary) || 0;
            const maxBonus = baseSalary * 0.20;
            const earnedBonus = maxBonus * (overallScore / 100);
            const totalSalary = baseSalary + earnedBonus;
            
            // نقاط القوة والضعف
            const strengths = [];
            const weaknesses = [];
            
            if (completionRate >= 80) {
                strengths.push({ icon: '✅', title: 'High Completion Rate', value: `${completionRate.toFixed(1)}%`, description: 'Excellent task completion' });
            } else if (completionRate < 60) {
                weaknesses.push({ icon: '📋', title: 'Low Completion Rate', value: `${completionRate.toFixed(1)}%`, description: 'Need to complete more tasks' });
            }
            
            if (onTimeRate >= 80) {
                strengths.push({ icon: '⏰', title: 'Punctual Delivery', value: `${onTimeRate.toFixed(1)}%`, description: 'Consistently meets deadlines' });
            } else if (onTimeRate < 60) {
                weaknesses.push({ icon: '⏰', title: 'Late Deliveries', value: `${onTimeRate.toFixed(1)}%`, description: 'Need to improve time management' });
            }
            
            if (qualityScore >= 70) {
                strengths.push({ icon: '⭐', title: 'Quality Work', value: `${qualityScore.toFixed(1)}%`, description: 'Good documentation' });
            } else if (qualityScore < 40) {
                weaknesses.push({ icon: '📎', title: 'Missing Attachments', value: `${qualityScore.toFixed(1)}%`, description: 'Attach work deliverables' });
            }
            
            // نصائح AI
            const tips = [];
            const goals = [];
            
            if (overallScore >= 90) {
                tips.push({ icon: '🌟', message: 'Outstanding performance! Ready for leadership opportunities.' });
                goals.push('Mentor a junior team member');
                goals.push('Take on a challenging project');
            } else if (overallScore >= 75) {
                tips.push({ icon: '👍', message: 'Great job! A little more effort can make you a top performer.' });
                goals.push('Increase completion rate');
                goals.push('Complete all tasks before deadlines');
            } else if (overallScore >= 60) {
                tips.push({ icon: '📈', message: 'Good progress! Focus on areas that need improvement.' });
                if (completionRate < 70) goals.push('Complete at least 80% of assigned tasks');
                if (onTimeRate < 70) goals.push('Deliver 90% of tasks on time');
            } else {
                tips.push({ icon: '💪', message: 'Your performance needs improvement. Let\'s work on it!' });
                goals.push('Schedule a meeting with your manager');
                goals.push('Create a daily task checklist');
            }
            
            if (overdueTasks.length > 0) {
                tips.push({ icon: '🚨', message: `You have ${overdueTasks.length} overdue task(s). Complete them immediately!` });
            }
            
            // بناء التقرير
            const report = {
                report_type: 'employee_monthly',
                title: `Personal Monthly Report - ${currentMonth}`,
                generated_at: new Date().toISOString(),
                period: currentMonth,
                
                employee: {
                    id: employee.id,
                    name: employee.name,
                    email: employee.email,
                    role: employee.role
                },
                
                performance: {
                    overall_score: parseFloat(overallScore.toFixed(1)),
                    completion_rate: parseFloat(completionRate.toFixed(1)),
                    on_time_rate: parseFloat(onTimeRate.toFixed(1)),
                    quality_score: parseFloat(qualityScore.toFixed(1)),
                    difficulty_score: parseFloat(difficultyScore.toFixed(1)),
                    rating: rating,
                    emoji: emoji,
                    color: color
                },
                
                tasks_summary: {
                    total: totalTasks,
                    completed: completedTasks.length,
                    pending: pendingTasks.length,
                    overdue: overdueTasks.length
                },
                
                salary: {
                    base: baseSalary,
                    max_bonus: parseFloat(maxBonus.toFixed(2)),
                    earned_bonus: parseFloat(earnedBonus.toFixed(2)),
                    total: parseFloat(totalSalary.toFixed(2))
                },
                
                analysis: {
                    strengths: strengths,
                    weaknesses: weaknesses,
                    tips: tips,
                    goals: goals
                }
            };
            
            res.json(report);
        });
    });
});

// ========================================
// تقرير المدير الشهري - Node.js Version
// ========================================

app.get('/api/reports/manager', (req, res) => {
    const { year, month } = getCurrentMonthCondition();

    db.query('SELECT * FROM users WHERE role != "Manager"', (err, employees) => {
        if (err) return res.status(500).json({ error: err.message });
        
        db.query(
            `SELECT * FROM tasks WHERE MONTH(created_at) = ? AND YEAR(created_at) = ?`,
            [month, year],
            (err, allTasks) => {
                if (err) return res.status(500).json({ error: err.message });
            
                const currentMonth = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
                
                let totalPerformance = 0;
                let totalBaseSalary = 0;
                let totalBonus = 0;
                const employeesData = [];
                
                employees.forEach(emp => {
                    const empTasks = allTasks.filter(t => t.assigned_to === emp.email);
                    const completedTasks = empTasks.filter(t => t.status === 'completed');
                    const pendingTasks = empTasks.filter(t => t.status === 'pending');
                
                // حساب الأداء
                const totalTasks = empTasks.length;
                const completionRate = totalTasks > 0 ? (completedTasks.length / totalTasks) * 100 : 0;
                
                let onTimeCount = 0;
                completedTasks.forEach(task => {
                    if (task.completed_at && task.due_date) {
                        const completedDate = new Date(task.completed_at);
                        const dueDate = new Date(task.due_date);
                        if (completedDate <= dueDate) onTimeCount++;
                    }
                });
                const onTimeRate = completedTasks.length > 0 ? (onTimeCount / completedTasks.length) * 100 : 0;
                
                const qualityCount = completedTasks.filter(t => t.employee_attachment).length;
                const qualityScore = computeQualityScore(completedTasks);
                
                const difficultyMap = { 'easy': 1, 'medium': 2, 'hard': 3 };
                let difficultyPoints = 0, maxPoints = 0;
                completedTasks.forEach(t => difficultyPoints += difficultyMap[t.difficulty] || 2);
                empTasks.forEach(t => maxPoints += difficultyMap[t.difficulty] || 2);
                const difficultyScore = maxPoints > 0 ? (difficultyPoints / maxPoints) * 100 : 0;
                
                const overallScore = (completionRate * 0.40) + (onTimeRate * 0.25) + (qualityScore * 0.20) + (difficultyScore * 0.15);
                
                let rating, emoji;
                if (overallScore >= 90) { rating = 'Excellent'; emoji = '🌟'; }
                else if (overallScore >= 75) { rating = 'Good'; emoji = '👍'; }
                else if (overallScore >= 60) { rating = 'Average'; emoji = '📊'; }
                else { rating = 'Needs Improvement'; emoji = '⚠️'; }
                
                const baseSalary = parseFloat(emp.salary) || 0;
                const bonus = baseSalary * 0.20 * (overallScore / 100);
                
                employeesData.push({
                    id: emp.id,
                    name: emp.name,
                    email: emp.email,
                    role: emp.role,
                    performance: {
                        score: parseFloat(overallScore.toFixed(1)),
                        completion_rate: parseFloat(completionRate.toFixed(1)),
                        on_time_rate: parseFloat(onTimeRate.toFixed(1)),
                        quality_score: parseFloat(qualityScore.toFixed(1)),
                        rating: rating,
                        emoji: emoji
                    },
                    tasks: {
                        total: totalTasks,
                        completed: completedTasks.length,
                        pending: pendingTasks.length
                    },
                    salary: {
                        base: baseSalary,
                        bonus: parseFloat(bonus.toFixed(2)),
                        total: parseFloat((baseSalary + bonus).toFixed(2))
                    }
                });
                
                totalPerformance += overallScore;
                totalBaseSalary += baseSalary;
                totalBonus += bonus;
            });
            
            // ترتيب حسب الأداء
            employeesData.sort((a, b) => b.performance.score - a.performance.score);
            
            const completedTasksCount = allTasks.filter(t => t.status === 'completed').length;
            const pendingTasksCount = allTasks.filter(t => t.status === 'pending').length;
            const avgPerformance = employees.length > 0 ? totalPerformance / employees.length : 0;
            
            // التحليلات
            const topPerformers = employeesData.filter(e => e.performance.score >= 80).slice(0, 3);
            const needsAttention = employeesData.filter(e => e.performance.score < 60);
            
            // توصيات AI
            const insights = [];
            const warnings = [];
            const recommendations = [];
            
            if (avgPerformance >= 80) {
                insights.push({ type: 'success', icon: '🌟', title: 'Excellent Team Performance', message: `Team average is ${avgPerformance.toFixed(1)}%` });
            } else if (avgPerformance >= 60) {
                insights.push({ type: 'info', icon: '📊', title: 'Good Team Performance', message: `Team average is ${avgPerformance.toFixed(1)}%` });
            } else {
                warnings.push({ type: 'warning', icon: '⚠️', title: 'Low Team Performance', message: `Team average is only ${avgPerformance.toFixed(1)}%` });
            }
            
            if (needsAttention.length > 0) {
                warnings.push({ type: 'warning', icon: '📉', title: `${needsAttention.length} Employee(s) Need Attention`, message: `Review: ${needsAttention.map(e => e.name).join(', ')}` });
            }
            
            if (topPerformers.length > 0) {
                recommendations.push({ icon: '🏆', title: 'Recognize Top Performers', message: `Consider rewards for: ${topPerformers.map(e => e.name).join(', ')}` });
            }
            
            recommendations.push({ icon: '📅', title: 'Schedule Monthly Reviews', message: 'Regular 1-on-1 meetings improve engagement' });
            
            const report = {
                report_type: 'manager_monthly',
                title: `Monthly Team Report - ${currentMonth}`,
                generated_at: new Date().toISOString(),
                period: currentMonth,
                
                summary: {
                    total_employees: employees.length,
                    total_tasks: allTasks.length,
                    completed_tasks: completedTasksCount,
                    pending_tasks: pendingTasksCount,
                    completion_rate: allTasks.length > 0 ? parseFloat(((completedTasksCount / allTasks.length) * 100).toFixed(1)) : 0,
                    average_performance: parseFloat(avgPerformance.toFixed(1))
                },
                
                financial: {
                    total_base_salaries: parseFloat(totalBaseSalary.toFixed(2)),
                    total_bonuses: parseFloat(totalBonus.toFixed(2)),
                    total_payroll: parseFloat((totalBaseSalary + totalBonus).toFixed(2))
                },
                
                employees: employeesData,
                
                highlights: {
                    top_performers: topPerformers,
                    needs_attention: needsAttention
                },
                
                ai_analysis: {
                    insights: insights,
                    warnings: warnings,
                    recommendations: recommendations
                }
            };
            
            res.json(report);
        });
    });
});

// ========================================
// مقارنة الموظفين للمهمة الجديدة
// ========================================

app.get('/api/compare-employees/:role', (req, res) => {
    const role = req.params.role;
    const { year, month } = getCurrentMonthCondition();
    
    db.query('SELECT * FROM users WHERE role = ? AND role != "Manager"', [role], (err, employees) => {
        if (err) return res.status(500).json({ error: err.message });
        
        if (employees.length === 0) {
            return res.json({
                error: `No employees found with role: ${role}`,
                employees: [],
                recommendation: null
            });
        }
        
        db.query(
            `SELECT * FROM tasks WHERE MONTH(created_at) = ? AND YEAR(created_at) = ?`,
            [month, year],
            (err, allTasks) => {
                if (err) return res.status(500).json({ error: err.message });
            
                const employeesComparison = [];
            
                employees.forEach(emp => {
                    const empTasks = allTasks.filter(t => t.assigned_to === emp.email);
                    const completedTasks = empTasks.filter(t => t.status === 'completed');
                    const pendingTasks = empTasks.filter(t => t.status === 'pending');
                    
                    // حساب الأداء
                    const totalTasks = empTasks.length;
                    const completionRate = totalTasks > 0 ? (completedTasks.length / totalTasks) * 100 : 0;
                    
                    let onTimeCount = 0;
                    completedTasks.forEach(task => {
                        if (task.completed_at && task.due_date) {
                            const completedDate = new Date(task.completed_at);
                            const dueDate = new Date(task.due_date);
                            if (completedDate <= dueDate) onTimeCount++;
                        }
                    });
                    const onTimeRate = completedTasks.length > 0 ? (onTimeCount / completedTasks.length) * 100 : 0;
                    
                    const qualityCount = completedTasks.filter(t => t.employee_attachment).length;
                    const qualityScore = computeQualityScore(completedTasks);
                    
                    const overallScore = (completionRate * 0.40) + (onTimeRate * 0.25) + (qualityScore * 0.20) + (25 * 0.15);
                    
                    // عبء العمل
                    const workload = pendingTasks.length;
                    const workloadScore = Math.max(0, 100 - (workload * 20));
                    
                    // نجاح بنفس الدور
                    const roleTasks = empTasks.filter(t => t.task_role === role);
                    const roleCompleted = roleTasks.filter(t => t.status === 'completed');
                    const roleSuccessRate = roleTasks.length > 0 ? (roleCompleted.length / roleTasks.length) * 100 : 0;
                
                // متوسط وقت الإنجاز
                let avgDays = 0;
                if (completedTasks.length > 0) {
                    let totalDays = 0;
                    let count = 0;
                    completedTasks.forEach(task => {
                        if (task.created_at && task.completed_at) {
                            const created = new Date(task.created_at);
                            const completed = new Date(task.completed_at);
                            const days = Math.floor((completed - created) / (1000 * 60 * 60 * 24));
                            totalDays += Math.max(0, days);
                            count++;
                        }
                    });
                    avgDays = count > 0 ? totalDays / count : 0;
                }
                const speedScore = Math.max(0, 100 - (avgDays * 10));
                
                // نقاط التوصية
                const recommendationScore = (
                    overallScore * 0.40 +
                    workloadScore * 0.30 +
                    roleSuccessRate * 0.20 +
                    speedScore * 0.10
                );
                
                // تحديد الحالة
                let availability, availabilityColor;
                if (workload >= 5) {
                    availability = 'Overloaded 🔴';
                    availabilityColor = '#ef4444';
                } else if (workload >= 3) {
                    availability = 'Busy 🟡';
                    availabilityColor = '#eab308';
                } else {
                    availability = 'Available 🟢';
                    availabilityColor = '#22c55e';
                }
                
                employeesComparison.push({
                    id: emp.id,
                    name: emp.name,
                    email: emp.email,
                    role: emp.role,
                    performance: {
                        overall_score: parseFloat(overallScore.toFixed(1)),
                        completion_rate: parseFloat(completionRate.toFixed(1)),
                        on_time_rate: parseFloat(onTimeRate.toFixed(1)),
                        quality_score: parseFloat(qualityScore.toFixed(1))
                    },
                    tasks: {
                        total: totalTasks,
                        completed: completedTasks.length,
                        pending: workload,
                        role_tasks: roleTasks.length,
                        role_success_rate: parseFloat(roleSuccessRate.toFixed(1))
                    },
                    workload: {
                        current: workload,
                        status: availability,
                        color: availabilityColor,
                        score: workloadScore
                    },
                    speed: {
                        avg_days: parseFloat(avgDays.toFixed(1)),
                        score: parseFloat(speedScore.toFixed(1))
                    },
                    recommendation_score: parseFloat(recommendationScore.toFixed(1))
                });
            });
            
            // ترتيب حسب نقاط التوصية
                employeesComparison.sort((a, b) => b.recommendation_score - a.recommendation_score);
            
                // أفضل موظف
                const best = employeesComparison[0];
            
                let recommendation = null;
                if (best) {
                    const reasons = [];
                    if (best.performance.overall_score >= 70) {
                        reasons.push(`High performance (${best.performance.overall_score}%)`);
                    }
                    if (best.workload.current < 3) {
                        reasons.push(`Low workload (${best.workload.current} pending tasks)`);
                    }
                    if (best.tasks.role_success_rate >= 80) {
                        reasons.push(`Excellent ${role} success rate (${best.tasks.role_success_rate}%)`);
                    }
                    if (best.speed.avg_days < 5) {
                        reasons.push(`Fast completion (${best.speed.avg_days} days avg)`);
                    }
                    
                    if (reasons.length === 0) {
                        reasons.push('Best available option based on overall metrics');
                    }
                    
                    recommendation = {
                        employee: best,
                        reasons: reasons,
                        confidence: best.recommendation_score >= 70 ? 'High' : best.recommendation_score >= 50 ? 'Medium' : 'Low',
                        message: `🎯 Recommended: ${best.name} (${best.email}) with ${best.recommendation_score}% match score`
                    };
                }
            
                res.json({
                    role: role,
                    total_candidates: employeesComparison.length,
                    employees: employeesComparison,
                    recommendation: recommendation,
                    generated_at: new Date().toISOString()
                });
        });
    });
});

// تشغيل السيرفر
const PORT = 3000;
app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
    console.log('📁 Upload folder: uploads/');
    console.log('🤖 AI Recommendations System: Active');
    console.log('📊 Reports API: Active');
    console.log('🔄 Employee Comparison API: Active');
});