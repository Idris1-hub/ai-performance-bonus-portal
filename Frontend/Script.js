/**
 * TaskGenius - Integrated Script with AI Recommendations
 */

let currentEmployeeId = null;
let currentTaskId = null;
let aiRecommendedEmployeeEmail = null;

document.addEventListener('DOMContentLoaded', () => {
    initTheme();
    setupPasswordToggle();
    
    const loginForm = document.getElementById('loginForm');
    if (loginForm) {
        loginForm.addEventListener('submit', handleLogin);
    }

    // للمدير
    if (document.getElementById('employeeList')) {
        loadTeamData();
        loadAllTasks();
        loadDashboardStats();
    }
    
    // للموظف
    if (document.getElementById('empDashboard')) {
        loadEmployeeDashboard();
        loadEmployeeTasks();
    }

    setupForms();
});

// ========================================
// 🌙 Dark / Light Mode
// ========================================

function initTheme() {
    const saved = localStorage.getItem('theme') || 'dark';
    applyTheme(saved);
}

function toggleTheme() {
    const current = localStorage.getItem('theme') || 'dark';
    const next = current === 'dark' ? 'light' : 'dark';
    localStorage.setItem('theme', next);
    applyTheme(next);
}

function applyTheme(theme) {
    const body = document.body;
    const icon = document.getElementById('themeIcon');
    const label = document.getElementById('themeLabel');

    if (theme === 'light') {
        body.classList.add('light-mode');
        if (icon)  { icon.className = 'fas fa-sun'; }
        if (label) { label.textContent = 'Dark Mode'; }
    } else {
        body.classList.remove('light-mode');
        if (icon)  { icon.className = 'fas fa-moon'; }
        if (label) { label.textContent = 'Light Mode'; }
    }
}

// --- وظيفة إظهار/إخفاء كلمة المرور ---
function setupPasswordToggle() {
    const togglePassword = document.getElementById('togglePassword');
    const passwordInput = document.getElementById('password');
    
    if (togglePassword && passwordInput) {
        togglePassword.addEventListener('click', function() {
            const type = passwordInput.getAttribute('type') === 'password' ? 'text' : 'password';
            passwordInput.setAttribute('type', type);
            this.classList.toggle('fa-eye');
            this.classList.toggle('fa-eye-slash');
        });
    }
}

// --- وظيفة تسجيل الدخول ---
async function handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;

    try {
        const response = await fetch('http://localhost:3000/api/login', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        const data = await response.json();

        if (response.ok) {
            localStorage.setItem('userEmail', data.email);
            localStorage.setItem('userRole', data.role);
            localStorage.setItem('userName', data.name);
            localStorage.setItem('userId', data.id);
            localStorage.setItem('userSalary', data.salary);

            if (data.role.toLowerCase() === 'manager') {
                window.location.href = 'Manager.html';
            } else {
                window.location.href = 'Employee.html';
            }
        } else {
            alert("Login Failed: " + (data.error || "Invalid credentials"));
        }
    } catch (error) {
        console.error("Login Error:", error);
        alert("Server connection failed. Make sure the backend is running.");
    }
}

// ========================================
// Dashboard Stats
// ========================================

async function loadDashboardStats() {
    try {
        // جلب الملخص الشهري
        const response = await fetch('http://localhost:3000/api/ai/monthly-summary');
        const summary = await response.json();
        
        // تحديث الإحصائيات
        document.getElementById('totalTasks').textContent = summary.team_stats.total_tasks;
        document.getElementById('completedTasksCount').textContent = summary.team_stats.completed_tasks;
        document.getElementById('teamCount').textContent = summary.total_employees;
        document.getElementById('avgPerformance').textContent = summary.team_stats.average_performance + '%';
        
        // توليد توصية AI للـ Dashboard
        let aiRec = '';
        if (summary.needs_attention.length > 0) {
            aiRec = `⚠️ ${summary.needs_attention.length} employee(s) need attention: ${summary.needs_attention.map(e => e.name).join(', ')}. Consider scheduling performance reviews.`;
        } else if (summary.top_performers.length > 0) {
            aiRec = `🌟 Top performers this month: ${summary.top_performers.slice(0, 3).map(e => e.name).join(', ')}. Consider recognizing their achievements!`;
        } else {
            aiRec = '📊 Team performance is stable. Continue monitoring task completion and quality metrics.';
        }
        document.getElementById('aiRecommendation').textContent = aiRec;
        
    } catch (error) {
        console.error('Error loading dashboard stats:', error);
    }
}

// ========================================
// وظائف الموظف (Employee Side)
// ========================================

async function loadEmployeeDashboard() {
    const userEmail = localStorage.getItem('userEmail');
    const userSalary = localStorage.getItem('userSalary');
    
    if (!userEmail) {
        window.location.href = 'Login.html';
        return;
    }

    // جلب بيانات الموظف من الـ API مباشرة لضمان صحة الاسم
    try {
        const empResponse = await fetch(`http://localhost:3000/api/employees/email/${userEmail}`);
        if (empResponse.ok) {
            const empData = await empResponse.json();
            const empNameElement = document.getElementById('empName');
            if (empNameElement) {
                empNameElement.textContent = empData.name || 'Employee';
            }
            // تحديث localStorage بالاسم الصحيح
            localStorage.setItem('userName', empData.name);
        } else {
            // fallback من localStorage
            const userName = localStorage.getItem('userName');
            const empNameElement = document.getElementById('empName');
            if (empNameElement) {
                empNameElement.textContent = userName || 'Employee';
            }
        }
    } catch (e) {
        // fallback من localStorage عند فشل الاتصال
        const userName = localStorage.getItem('userName');
        const empNameElement = document.getElementById('empName');
        if (empNameElement) {
            empNameElement.textContent = userName || 'Employee';
        }
    }
    
    const empSalaryElement = document.getElementById('empSalary');
    if (empSalaryElement) {
        empSalaryElement.textContent = `OMR ${parseFloat(userSalary).toFixed(2)}`;
    }
    
    try {
        const response = await fetch(`http://localhost:3000/api/employees/${userEmail}/stats`);
        const stats = await response.json();
        
        document.getElementById('empActiveTasks').textContent = stats.activeTasks;
        document.getElementById('empCompletedTasks').textContent = stats.completedTasks;
        document.getElementById('empCompletionRate').textContent = stats.completionRate + '%';
    } catch (error) {
        console.error('Error loading stats:', error);
    }
    
    // تحميل بيانات الراتب والمكافأة
    await loadEmployeeBonus();
}

async function loadEmployeeTasks() {
    const userEmail = localStorage.getItem('userEmail');
    
    if (!userEmail) {
        window.location.href = 'Login.html';
        return;
    }
    
    try {
        const pendingResponse = await fetch(`http://localhost:3000/api/tasks/employee/${userEmail}/pending`);
        const pendingTasks = await pendingResponse.json();
        
        const completedResponse = await fetch(`http://localhost:3000/api/tasks/employee/${userEmail}/completed`);
        const completedTasks = await completedResponse.json();
        
        const pendingList = document.getElementById('pendingTasksList');
        if (pendingList) {
            if (pendingTasks.length === 0) {
                pendingList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-clipboard-list empty-icon"></i>
                        <p>No pending tasks.</p>
                    </div>
                `;
            } else {
                pendingList.innerHTML = '';
                pendingTasks.forEach(task => {
                    pendingList.innerHTML += createEmployeeTaskCard(task, false);
                });
            }
        }
        
        const completedList = document.getElementById('completedTasksList');
        if (completedList) {
            if (completedTasks.length === 0) {
                completedList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-check-double empty-icon"></i>
                        <p>No completed tasks yet.</p>
                    </div>
                `;
            } else {
                completedList.innerHTML = '';
                completedTasks.forEach(task => {
                    completedList.innerHTML += createEmployeeTaskCard(task, true);
                });
            }
        }
        
    } catch (err) {
        console.error("Error loading tasks:", err);
    }
}

function createEmployeeTaskCard(task, isCompleted) {
    const priorityClass = `priority-${task.priority}`;
    const statusClass = isCompleted ? 'task-status-completed' : 'task-status-pending';
    
    return `
        <div class="card task-item ${statusClass}" onclick="showEmployeeTaskDetails(${task.id})">
            <div class="task-item-header">
                <div>
                    <div class="task-item-title">${task.title}</div>
                    <div class="task-item-meta">
                        <span><i class="fas fa-calendar"></i> ${new Date(task.due_date).toLocaleDateString()}</span>
                        <span class="priority-badge ${priorityClass}">${getPriorityIcon(task.priority)} ${task.priority}</span>
                        <span class="difficulty-badge">⭐ ${task.difficulty}</span>
                    </div>
                </div>
                ${isCompleted ? '<span class="completed-task-badge"><i class="fas fa-check-circle"></i> Completed</span>' : ''}
            </div>
            <div class="task-item-description">${task.description}</div>
            ${!isCompleted ? `
                <div class="task-item-footer">
                    <span></span>
                    <button class="btn-primary task-action-btn" onclick="event.stopPropagation(); markAsDone(${task.id})">
                        <i class="fas fa-check"></i> Mark as Done
                    </button>
                </div>
            ` : ''}
        </div>
    `;
}

async function showEmployeeTaskDetails(taskId) {
    try {
        const response = await fetch(`http://localhost:3000/api/tasks/${taskId}`);
        const task = await response.json();
        
        document.getElementById('empTaskDetailTitle').textContent = task.title;
        document.getElementById('empTaskDetailDescription').textContent = task.description;
        document.getElementById('empTaskDetailPriority').innerHTML = `<span class="priority-badge priority-${task.priority}">${getPriorityIcon(task.priority)} ${task.priority}</span>`;
        document.getElementById('empTaskDetailDifficulty').textContent = `⭐ ${task.difficulty}`;
        document.getElementById('empTaskDetailDeadline').textContent = new Date(task.due_date).toLocaleDateString();
        document.getElementById('empTaskDetailStatus').innerHTML = task.status === 'completed' ? 
            '<span class="badge badge-green">Completed</span>' : 
            '<span class="badge badge-yellow">Pending</span>';
        
        // عرض مرفق المدير
        const attachmentRow = document.getElementById('empTaskAttachmentRow');
        if (task.attachment) {
            attachmentRow.style.display = 'block';
            const ext = task.attachment.split('.').pop().toLowerCase();
            const isZip = ext === 'zip' || ext === 'rar';
            document.getElementById('empTaskDetailAttachment').href = `http://localhost:3000/uploads/${task.attachment}`;
            document.getElementById('empTaskDetailAttachment').innerHTML = isZip
                ? `<i class="fas fa-file-archive"></i> Download ZIP File`
                : `<i class="fas fa-download"></i> Download File`;
        } else {
            attachmentRow.style.display = 'none';
        }

        // عرض مرفق الموظف (إذا كانت المهمة مكتملة)
        const empAttachmentRow = document.getElementById('empSubmittedAttachmentRow');
        if (empAttachmentRow) {
            if (task.employee_attachment) {
                empAttachmentRow.style.display = 'block';
                const ext = task.employee_attachment.split('.').pop().toLowerCase();
                const isZip = ext === 'zip' || ext === 'rar';
                const link = document.getElementById('empSubmittedAttachmentLink');
                link.href = `http://localhost:3000/uploads/${task.employee_attachment}`;
                link.innerHTML = isZip
                    ? `<i class="fas fa-file-archive"></i> Download My Submitted ZIP`
                    : `<i class="fas fa-download"></i> Download My Submitted File`;
            } else {
                empAttachmentRow.style.display = 'none';
            }
        }
        
        const uploadSection = document.getElementById('uploadSection');
        const footer = document.getElementById('empTaskModalFooter');
        
        if (task.status === 'pending') {
            uploadSection.style.display = 'block';
            footer.innerHTML = `
                <button type="button" class="btn-cancel" onclick="closeEmpTaskDetailsModal()">Close</button>
                <button type="button" class="btn-primary" onclick="markAsDone(${task.id})">
                    <i class="fas fa-check"></i> Mark as Done
                </button>
            `;
        } else {
            uploadSection.style.display = 'none';
            footer.innerHTML = `<button type="button" class="btn-cancel" onclick="closeEmpTaskDetailsModal()">Close</button>`;
        }
        
        document.getElementById('empTaskDetailsModal').style.display = 'flex';
    } catch (error) {
        console.error('Error loading task details:', error);
    }
}

function closeEmpTaskDetailsModal() {
    document.getElementById('empTaskDetailsModal').style.display = 'none';
}

async function markAsDone(taskId) {
    try {
        const fileInput = document.getElementById('employeeAttachment');
        const file = fileInput ? fileInput.files[0] : null;

        let response;

        if (file) {
            // رفع الملف مع تغيير الحالة
            const formData = new FormData();
            formData.append('employee_attachment', file);
            response = await fetch(`http://localhost:3000/api/tasks/${taskId}/complete`, {
                method: 'PUT',
                body: formData
            });
        } else {
            // تغيير الحالة فقط بدون ملف
            response = await fetch(`http://localhost:3000/api/tasks/${taskId}/status`, {
                method: 'PUT',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ status: 'completed' })
            });
        }

        if (response.ok) {
            alert('✅ Task marked as completed!');
            closeEmpTaskDetailsModal();
            loadEmployeeTasks();
            loadEmployeeDashboard();
        } else {
            alert('❌ Failed to complete task. Please try again.');
        }
    } catch (err) {
        console.error("Error updating task:", err);
        alert('❌ Connection error. Please check the server.');
    }
}

// ========================================
// وظائف المدير (Manager Side)
// ========================================

async function loadTeamData() {
    try {
        const response = await fetch('http://localhost:3000/api/employees');
        const members = await response.json();
        
        const employeeList = document.getElementById('employeeList');
        if (employeeList) {
            if (members.length === 0) {
                employeeList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-users-slash empty-icon"></i>
                        <p>No team members added yet.</p>
                        <button class="btn-primary" onclick="openEmployeeModal()">Add Your First Employee</button>
                    </div>
                `;
                return;
            }
            
            employeeList.innerHTML = '';
            members.forEach(member => {
                const card = document.createElement('div');
                card.className = 'card stat-card';
                card.style.cursor = 'pointer';
                card.style.textAlign = 'center';
                card.onclick = () => showEmployeeDetails(member.id);
                
                card.innerHTML = `
                    <div class="stat-icon">
                        <i class="fas fa-user-circle"></i>
                    </div>
                    <h3>${member.name}</h3>
                    <p class="text-cyan">${member.role}</p>
                    <p style="font-size: 0.85rem; color: var(--text-gray); margin-top: 0.5rem;">${member.email}</p>
                    <p style="font-size: 0.9rem; color: var(--accent-green); margin-top: 0.5rem; font-weight: 600;">
                        OMR ${parseFloat(member.salary).toFixed(2)}
                    </p>
                `;
                
                employeeList.appendChild(card);
            });
        }
    } catch (error) {
        console.error("Error loading team:", error);
    }
}

async function showEmployeeDetails(employeeId) {
    try {
        const response = await fetch(`http://localhost:3000/api/employees/${employeeId}`);
        const employee = await response.json();
        
        currentEmployeeId = employeeId;
        
        const nameParts = employee.name.split(' ');
        let initials = nameParts[0].charAt(0).toUpperCase();
        if (nameParts.length > 1) {
            initials += nameParts[1].charAt(0).toUpperCase();
        } else if (nameParts[0].length > 1) {
            initials += nameParts[0].charAt(1).toUpperCase();
        }
        
        const avatarElement = document.getElementById('detailAvatar');
        if (avatarElement) {
            avatarElement.textContent = initials;
        }
        
        document.getElementById('detailName').textContent = employee.name;
        document.getElementById('detailEmail').textContent = employee.email;
        document.getElementById('detailRole').textContent = employee.role;
        document.getElementById('detailJoined').textContent = new Date(employee.created_at).toLocaleDateString();
        
        try {
            const bonusResponse = await fetch(`http://localhost:3000/api/employees/${employee.email}/bonus`);
            const bonusData = await bonusResponse.json();
            
            document.getElementById('detailTotalSalary').textContent = `OMR ${bonusData.bonus.total_salary.toFixed(2)}`;
            
            const perfScore = bonusData.performance.performance_score;
            document.getElementById('detailPerformance').textContent = `${perfScore}%`;
            
            let emoji = '📊';
            if (perfScore >= 90) emoji = '🌟';
            else if (perfScore >= 75) emoji = '👍';
            else if (perfScore >= 60) emoji = '📊';
            else emoji = '📈';
            document.getElementById('detailPerformanceEmoji').textContent = emoji;
            
            window.currentEmployeeBonusData = bonusData;
            
        } catch (bonusError) {
            console.error('Error loading bonus data:', bonusError);
            document.getElementById('detailTotalSalary').textContent = `OMR ${parseFloat(employee.salary).toFixed(2)}`;
            document.getElementById('detailPerformance').textContent = '0%';
        }
        
        document.getElementById('employeeDetailsModal').style.display = 'flex';
    } catch (error) {
        console.error('Error fetching employee details:', error);
        alert('Failed to load employee details');
    }
}

function closeEmployeeDetailsModal() {
    document.getElementById('employeeDetailsModal').style.display = 'none';
    currentEmployeeId = null;
}

// جلب جميع المهام
async function loadAllTasks() {
    try {
        const response = await fetch('http://localhost:3000/api/tasks');
        const tasks = await response.json();
        
        const taskList = document.getElementById('taskList');
        if (taskList) {
            if (tasks.length === 0) {
                taskList.innerHTML = `
                    <div class="empty-state">
                        <i class="fas fa-clipboard-list empty-icon"></i>
                        <p>No active tasks found. Start by creating one.</p>
                        <button class="btn-primary" onclick="openTaskModal()">Create Your First Task</button>
                    </div>
                `;
                return;
            }
            
            taskList.innerHTML = '';
            tasks.forEach(task => {
                taskList.innerHTML += createManagerTaskCard(task);
            });
        }
    } catch (error) {
        console.error('Error loading tasks:', error);
    }
}

function createManagerTaskCard(task) {
    const priorityClass = `priority-${task.priority}`;
    const statusClass = task.status === 'completed' ? 'task-status-completed' : 'task-status-pending';
    
    return `
        <div class="card task-item ${statusClass}" onclick="showTaskDetails(${task.id})">
            <div class="task-item-header">
                <div>
                    <div class="task-item-title">${task.title}</div>
                    <div class="task-item-meta">
                        <span><i class="fas fa-briefcase"></i> ${task.task_role}</span>
                        <span><i class="fas fa-calendar"></i> ${new Date(task.due_date).toLocaleDateString()}</span>
                        <span class="priority-badge ${priorityClass}">${getPriorityIcon(task.priority)} ${task.priority}</span>
                        <span class="difficulty-badge">⭐ ${task.difficulty}</span>
                    </div>
                </div>
                <span class="badge ${task.status === 'completed' ? 'badge-green' : 'badge-yellow'}">${task.status}</span>
            </div>
            <div class="task-item-description">${task.description}</div>
            <div class="task-item-footer">
                <div class="task-assignee">
                    <div class="task-assignee-icon">${getInitials(task.assigned_to)}</div>
                    <span>${task.assigned_to}</span>
                </div>
            </div>
        </div>
    `;
}

async function showTaskDetails(taskId) {
    try {
        const response = await fetch(`http://localhost:3000/api/tasks/${taskId}`);
        const task = await response.json();
        
        document.getElementById('taskDetailTitle').textContent = task.title;
        document.getElementById('taskDetailDescription').textContent = task.description;
        document.getElementById('taskDetailRole').textContent = task.task_role;
        document.getElementById('taskDetailAssignee').textContent = task.assigned_to;
        document.getElementById('taskDetailPriority').innerHTML = `<span class="priority-badge priority-${task.priority}">${getPriorityIcon(task.priority)} ${task.priority}</span>`;
        document.getElementById('taskDetailDifficulty').textContent = `⭐ ${task.difficulty}`;
        document.getElementById('taskDetailDeadline').textContent = new Date(task.due_date).toLocaleDateString();
        document.getElementById('taskDetailStatus').innerHTML = task.status === 'completed' ? 
            '<span class="badge badge-green">Completed</span>' : 
            '<span class="badge badge-yellow">Pending</span>';
        
        // مرفق المدير
        const attachmentRow = document.getElementById('taskAttachmentRow');
        if (task.attachment) {
            attachmentRow.style.display = 'block';
            document.getElementById('taskDetailAttachment').href = `http://localhost:3000/uploads/${task.attachment}`;
        } else {
            attachmentRow.style.display = 'none';
        }

        // مرفق الموظف + لوحة التقييم
        const reviewPanel = document.getElementById('managerReviewPanel');
        if (task.status === 'completed' && task.employee_attachment) {
            reviewPanel.style.display = 'block';
            const ext = task.employee_attachment.split('.').pop().toLowerCase();
            const isZip = ['zip','rar'].includes(ext);
            reviewPanel.innerHTML = `
                <div style="border-top: 1px solid var(--border-light); padding-top: 1.2rem; margin-top: 0.5rem;">
                    <h4 style="color: var(--accent-cyan); margin-bottom: 1rem; display:flex; align-items:center; gap:0.5rem;">
                        <i class="fas fa-file-upload"></i> Employee Submitted Work
                    </h4>

                    <!-- رابط تحميل الملف -->
                    <div style="background: rgba(6,182,212,0.08); padding: 0.75rem 1rem; border-radius: 8px; margin-bottom: 1rem; display:flex; align-items:center; justify-content:space-between;">
                        <span style="color:var(--text-gray); font-size:0.85rem;">
                            <i class="fas fa-${isZip ? 'file-archive' : 'file'}"></i> ${task.employee_attachment}
                        </span>
                        <a href="http://localhost:3000/uploads/${task.employee_attachment}" 
                           download target="_blank"
                           style="color:var(--accent-cyan); font-size:0.85rem; font-weight:600; text-decoration:none;">
                            <i class="fas fa-download"></i> Download
                        </a>
                    </div>

                    <!-- زر تحليل AI -->
                    <button onclick="analyzeEmployeeFile(${task.id})" id="analyzeBtn"
                        style="width:100%; padding:0.6rem; background: linear-gradient(135deg,#7c3aed,#06b6d4);
                               color:white; border:none; border-radius:8px; cursor:pointer; font-weight:600; font-size:0.9rem; margin-bottom:1rem;">
                        <i class="fas fa-robot"></i> Analyze with AI
                    </button>

                    <!-- نتيجة التحليل -->
                    <div id="aiAnalysisResult" style="margin-bottom:1rem;"></div>

                    <!-- تقييم المدير -->
                    <div style="background: rgba(234,179,8,0.08); padding:1rem; border-radius:10px; border: 1px solid rgba(234,179,8,0.2);">
                        <h5 style="color:var(--accent-yellow); margin-bottom:0.75rem; display:flex; align-items:center; gap:0.4rem;">
                            <i class="fas fa-star"></i> Your Rating
                        </h5>
                        <div style="display:flex; gap:0.5rem; margin-bottom:0.75rem;" id="starRating">
                            ${[1,2,3,4,5].map(i => `
                                <span onclick="setRating(${i})" data-star="${i}"
                                    style="font-size:1.8rem; cursor:pointer; transition:transform 0.15s; opacity:${(task.manager_rating||0) >= i ? 1 : 0.3}; color: #fbbf24;"
                                    onmouseover="hoverRating(${i})" onmouseout="resetRatingHover(currentRating)">⭐</span>
                            `).join('')}
                            <span id="ratingLabel" style="color:var(--text-gray); font-size:0.85rem; margin-left:0.5rem; align-self:center;">
                                ${task.manager_rating ? getRatingLabel(task.manager_rating) : 'Select rating'}
                            </span>
                        </div>
                        <textarea id="managerFeedback" placeholder="Write feedback for the employee (optional)..."
                            style="width:100%; padding:0.7rem; background:var(--input-bg); border:1px solid var(--border-color);
                                   border-radius:8px; color:var(--text-white); font-size:0.85rem; resize:vertical; min-height:70px; font-family:inherit;"
                        >${task.manager_feedback || ''}</textarea>
                        <button onclick="submitManagerReview(${task.id})"
                            style="margin-top:0.6rem; width:100%; padding:0.6rem; background:var(--accent-green);
                                   color:white; border:none; border-radius:8px; cursor:pointer; font-weight:600; font-size:0.9rem;">
                            <i class="fas fa-save"></i> Save Review
                        </button>
                    </div>
                </div>
            `;

            // تحميل التحليل الموجود إذا كان متوفراً
            currentRating = task.manager_rating || 0;
            loadExistingAnalysis(task.id, task.manager_rating);
        } else {
            if (reviewPanel) reviewPanel.style.display = 'none';
        }
        
        document.getElementById('taskDetailsModal').style.display = 'flex';
    } catch (error) {
        console.error('Error loading task details:', error);
    }
}

// ===== دوال تقييم المدير =====
let currentRating = 0;

function getRatingLabel(r) {
    return ['','Poor','Fair','Good','Very Good','Excellent'][r] || '';
}

function setRating(val) {
    currentRating = val;
    console.log('Rating set to:', val); // للتحقق
    document.querySelectorAll('#starRating span[data-star]').forEach(s => {
        const starVal = parseInt(s.dataset.star);
        s.style.opacity = starVal <= val ? '1' : '0.3';
        s.style.color = '#fbbf24'; // لون ذهبي دائماً
    });
    const label = document.getElementById('ratingLabel');
    if (label) label.textContent = getRatingLabel(val);
}

function hoverRating(val) {
    document.querySelectorAll('#starRating span[data-star]').forEach(s => {
        s.style.opacity = parseInt(s.dataset.star) <= val ? '1' : '0.3';
        s.style.transform = parseInt(s.dataset.star) <= val ? 'scale(1.2)' : 'scale(1)';
    });
}

function resetRatingHover(current) {
    document.querySelectorAll('#starRating span[data-star]').forEach(s => {
        s.style.opacity = parseInt(s.dataset.star) <= current ? '1' : '0.3';
        s.style.transform = 'scale(1)';
    });
}

async function submitManagerReview(taskId) {
    console.log('Submitting review - currentRating:', currentRating);
    
    if (!currentRating || currentRating < 1) {
        alert('⭐ Please select a rating first (click on stars)');
        return;
    }
    
    const feedback = document.getElementById('managerFeedback')?.value || '';
    
    try {
        const res = await fetch(`http://localhost:3000/api/tasks/${taskId}/manager-review`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
                rating: parseInt(currentRating), 
                feedback: feedback 
            })
        });
        
        const data = await res.json();
        console.log('Server response:', data);
        
        if (res.ok) {
            alert(`✅ Review saved successfully!\nRating: ${getRatingLabel(currentRating)} (${currentRating}/5)\nFeedback: ${feedback || '(none)'}`);
        } else {
            alert(`❌ Failed to save review: ${data.error || 'Unknown error'}`);
        }
    } catch (e) {
        console.error('Review error:', e);
        alert('❌ Connection error: ' + e.message);
    }
}

async function analyzeEmployeeFile(taskId) {
    const btn = document.getElementById('analyzeBtn');
    const resultDiv = document.getElementById('aiAnalysisResult');
    if (btn) {
        btn.disabled = true;
        btn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Analyzing...';
    }
    if (resultDiv) {
        resultDiv.innerHTML = `<div style="text-align:center; padding:1rem; color:var(--text-gray);">
            <i class="fas fa-spinner fa-spin"></i> AI is reading the file...
        </div>`;
    }
    try {
        const res = await fetch(`http://localhost:3000/api/tasks/${taskId}/analyze-file`, { method: 'POST' });
        const data = await res.json();
        if (data.success) {
            renderAnalysis(data.analysis, resultDiv);
        } else {
            if (resultDiv) resultDiv.innerHTML = `<div style="color:var(--accent-red);">${data.error || 'Analysis failed'}</div>`;
        }
    } catch (e) {
        if (resultDiv) resultDiv.innerHTML = `<div style="color:var(--accent-red);">Connection error</div>`;
    } finally {
        if (btn) {
            btn.disabled = false;
            btn.innerHTML = '<i class="fas fa-robot"></i> Re-analyze';
        }
    }
}

async function loadExistingAnalysis(taskId, existingRating) {
    currentRating = existingRating || 0;
    try {
        const res = await fetch(`http://localhost:3000/api/tasks/${taskId}/analysis`);
        const data = await res.json();
        const resultDiv = document.getElementById('aiAnalysisResult');
        if (data.ai_analysis && resultDiv) {
            renderAnalysis(data.ai_analysis, resultDiv);
            const btn = document.getElementById('analyzeBtn');
            if (btn) btn.innerHTML = '<i class="fas fa-robot"></i> Re-analyze';
        }
    } catch(e) {}
}

function renderAnalysis(analysis, container) {
    if (!container || !analysis) return;
    const verdictColors = {
        'Excellent': '#22c55e', 'Good': '#06b6d4',
        'Acceptable': '#eab308', 'Needs Improvement': '#ef4444'
    };
    const color = verdictColors[analysis.verdict] || '#94a3b8';
    const stars = '⭐'.repeat(analysis.ai_rating || 0);

    container.innerHTML = `
        <div style="background: rgba(124,58,237,0.08); border:1px solid rgba(124,58,237,0.2);
                    border-radius:10px; padding:1rem; margin-bottom:0.75rem;">
            <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.75rem;">
                <span style="color:var(--primary-light); font-weight:600; font-size:0.9rem;">
                    <i class="fas fa-robot"></i> AI Analysis
                </span>
                <div style="display:flex; align-items:center; gap:0.5rem;">
                    <span style="font-size:0.85rem;">${stars}</span>
                    <span style="color:${color}; font-weight:700; font-size:0.85rem;">${analysis.verdict}</span>
                    <span style="color:var(--accent-cyan); font-weight:700;">Score: ${analysis.quality_score}%</span>
                </div>
            </div>
            <p style="color:var(--text-gray); font-size:0.85rem; margin-bottom:0.75rem; line-height:1.5;">
                ${analysis.summary}
            </p>
            <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                <div style="background:rgba(34,197,94,0.08); padding:0.6rem; border-radius:6px;">
                    <div style="color:#22c55e; font-size:0.75rem; font-weight:600; margin-bottom:0.3rem;">💪 Strengths</div>
                    ${(analysis.strengths||[]).map(s=>`<div style="color:var(--text-gray);font-size:0.78rem;">• ${s}</div>`).join('')}
                </div>
                <div style="background:rgba(239,68,68,0.08); padding:0.6rem; border-radius:6px;">
                    <div style="color:#ef4444; font-size:0.75rem; font-weight:600; margin-bottom:0.3rem;">📈 Improvements</div>
                    ${(analysis.improvements||[]).map(i=>`<div style="color:var(--text-gray);font-size:0.78rem;">• ${i}</div>`).join('')}
                </div>
            </div>
        </div>
    `;
}

function closeTaskDetailsModal() {
    document.getElementById('taskDetailsModal').style.display = 'none';
    currentRating = 0;
}

// ========================================
// 🤖 AI Recommendations System
// ========================================

// 1. تحميل الموظفين مع توصية AI
async function loadEmployeesByRoleWithAI() {
    const roleSelect = document.getElementById('taskRole');
    const assigneeSelect = document.getElementById('taskAssignee');
    const selectedRole = roleSelect.value;
    const aiBox = document.getElementById('aiRecommendationBox');
    const comparisonBox = document.getElementById('employeeComparisonBox');
    
    if (!selectedRole) {
        assigneeSelect.innerHTML = '<option value="" disabled selected>Select Category First</option>';
        assigneeSelect.disabled = true;
        aiBox.style.display = 'none';
        if (comparisonBox) comparisonBox.style.display = 'none';
        return;
    }
    
    // إظهار قسم المقارنة
    if (comparisonBox) {
        comparisonBox.style.display = 'block';
        document.getElementById('comparisonLoading').style.display = 'block';
        document.getElementById('comparisonContent').style.display = 'none';
    }
    
    try {
        // جلب مقارنة الموظفين (Python أولاً ثم Node.js)
        let comparisonData = null;
        let usedService = 'Node.js 📦';
        
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);
            
            const pythonResponse = await fetch(`http://localhost:5000/api/ai/compare-employees/${selectedRole}`, {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            
            if (pythonResponse.ok) {
                comparisonData = await pythonResponse.json();
                usedService = 'Python AI 🐍';
                console.log('✅ Using Python AI for comparison');
            }
        } catch (pythonError) {
            console.log('⚠️ Python AI not available, using Node.js...');
        }
        
        // إذا فشل Python، استخدم Node.js
        if (!comparisonData) {
            const nodeResponse = await fetch(`http://localhost:3000/api/compare-employees/${selectedRole}`);
            comparisonData = await nodeResponse.json();
            console.log('✅ Using Node.js for comparison');
        }
        
        assigneeSelect.disabled = false;
        
        if (!comparisonData.employees || comparisonData.employees.length === 0) {
            assigneeSelect.innerHTML = '<option value="" disabled selected>No employees in this category</option>';
            aiBox.style.display = 'none';
            if (comparisonBox) comparisonBox.style.display = 'none';
        } else {
            // إنشاء قائمة الموظفين
            assigneeSelect.innerHTML = '<option value="" disabled selected>Select Employee</option>';
            comparisonData.employees.forEach(emp => {
                const icon = emp.workload.current >= 5 ? '🔴' : 
                            emp.workload.current >= 3 ? '🟡' : '🟢';
                assigneeSelect.innerHTML += `<option value="${emp.email}">${icon} ${emp.name} (${emp.workload.current} pending)</option>`;
            });
            
            // عرض المقارنة التفصيلية
            if (comparisonBox && comparisonData.employees.length > 0) {
                document.getElementById('comparisonLoading').style.display = 'none';
                document.getElementById('comparisonContent').style.display = 'block';
                document.getElementById('comparisonSource').textContent = usedService;
                
                // عرض التوصية
                if (comparisonData.recommendation) {
                    const rec = comparisonData.recommendation;
                    const emp = rec.employee;
                    
                    aiRecommendedEmployeeEmail = emp.email;
                    
                    document.getElementById('recommendedName').textContent = `${emp.name} (${emp.email})`;
                    document.getElementById('recommendedScore').textContent = `Match Score: ${emp.recommendation_score}% • ${rec.confidence} Confidence`;
                    
                    // عرض الأسباب
                    const reasonsHtml = rec.reasons.map(reason => 
                        `<span style="background: rgba(34, 197, 94, 0.2); color: #22c55e; padding: 4px 10px; border-radius: 20px; font-size: 0.8rem;">✓ ${reason}</span>`
                    ).join('');
                    document.getElementById('recommendedReasons').innerHTML = reasonsHtml;
                }
                
                // عرض جدول المقارنة
                let tableHtml = `
                    <table style="width: 100%; border-collapse: collapse; font-size: 0.85rem;">
                        <thead>
                            <tr style="background: rgba(0,0,0,0.3); color: var(--text-gray);">
                                <th style="padding: 10px; text-align: left;">Employee</th>
                                <th style="padding: 10px; text-align: center;">Score</th>
                                <th style="padding: 10px; text-align: center;">Performance</th>
                                <th style="padding: 10px; text-align: center;">Workload</th>
                                <th style="padding: 10px; text-align: center;">Action</th>
                            </tr>
                        </thead>
                        <tbody>
                `;
                
                comparisonData.employees.forEach((emp, index) => {
                    const isRecommended = index === 0;
                    const rowBg = isRecommended ? 'rgba(34, 197, 94, 0.1)' : 'transparent';
                    
                    tableHtml += `
                        <tr style="background: ${rowBg}; border-bottom: 1px solid rgba(255,255,255,0.1);">
                            <td style="padding: 10px;">
                                <div style="display: flex; align-items: center; gap: 0.5rem;">
                                    ${isRecommended ? '🏆' : ''}
                                    <div>
                                        <div style="color: var(--text-white); font-weight: ${isRecommended ? '600' : '400'};">${emp.name}</div>
                                        <div style="color: var(--text-gray); font-size: 0.75rem;">${emp.email}</div>
                                    </div>
                                </div>
                            </td>
                            <td style="padding: 10px; text-align: center;">
                                <span style="background: ${emp.recommendation_score >= 70 ? 'rgba(34, 197, 94, 0.2)' : emp.recommendation_score >= 50 ? 'rgba(234, 179, 8, 0.2)' : 'rgba(239, 68, 68, 0.2)'}; 
                                       color: ${emp.recommendation_score >= 70 ? '#22c55e' : emp.recommendation_score >= 50 ? '#eab308' : '#ef4444'};
                                       padding: 4px 10px; border-radius: 20px; font-weight: 600;">
                                    ${emp.recommendation_score}%
                                </span>
                            </td>
                            <td style="padding: 10px; text-align: center;">
                                <div style="color: var(--text-white);">${emp.performance.overall_score}%</div>
                                <div style="color: var(--text-gray); font-size: 0.7rem;">${emp.tasks.completed}/${emp.tasks.total} tasks</div>
                            </td>
                            <td style="padding: 10px; text-align: center;">
                                <span style="color: ${emp.workload.color};">${emp.workload.status}</span>
                            </td>
                            <td style="padding: 10px; text-align: center;">
                                <button type="button" onclick="selectEmployee('${emp.email}')" 
                                        style="background: ${isRecommended ? 'var(--accent-green)' : 'var(--primary)'}; 
                                               color: white; border: none; padding: 6px 12px; border-radius: 6px; 
                                               cursor: pointer; font-size: 0.8rem;">
                                    Select
                                </button>
                            </td>
                        </tr>
                    `;
                });
                
                tableHtml += '</tbody></table>';
                document.getElementById('employeesComparisonList').innerHTML = tableHtml;
            }
            
            // إخفاء صندوق AI القديم (نستخدم الجديد)
            aiBox.style.display = 'none';
        }
    } catch (error) {
        console.error('Error loading AI comparison:', error);
        if (comparisonBox) comparisonBox.style.display = 'none';
        // Fallback to normal loading
        loadEmployeesByRole();
    }
}

// اختيار موظف من جدول المقارنة
function selectEmployee(email) {
    document.getElementById('taskAssignee').value = email;
    checkEmployeeWorkload();
}

// استخدام الموظف الموصى به
function useRecommendedEmployee() {
    if (aiRecommendedEmployeeEmail) {
        document.getElementById('taskAssignee').value = aiRecommendedEmployeeEmail;
        checkEmployeeWorkload();
    }
}

// استخدام توصية AI
function useAIRecommendation() {
    if (aiRecommendedEmployeeEmail) {
        document.getElementById('taskAssignee').value = aiRecommendedEmployeeEmail;
        checkEmployeeWorkload();
    }
}

// 2. فحص تحميل الموظف عند الاختيار
async function checkEmployeeWorkload() {
    const email = document.getElementById('taskAssignee').value;
    const warningBox = document.getElementById('workloadWarningBox');
    
    if (!email) {
        warningBox.style.display = 'none';
        return;
    }
    
    try {
        const response = await fetch(`http://localhost:3000/api/ai/workload-warning/${email}`);
        const data = await response.json();
        
        if (data.warning) {
            warningBox.style.display = 'block';
            warningBox.style.background = data.warning.color + '20';
            warningBox.style.borderLeft = `4px solid ${data.warning.color}`;
            
            document.getElementById('workloadIcon').textContent = data.warning.icon;
            document.getElementById('workloadTitle').textContent = data.warning.title;
            document.getElementById('workloadMessage').textContent = data.warning.message;
        } else {
            warningBox.style.display = 'none';
        }
    } catch (error) {
        console.error('Error checking workload:', error);
        warningBox.style.display = 'none';
    }
}

// Fallback function
async function loadEmployeesByRole() {
    const roleSelect = document.getElementById('taskRole');
    const assigneeSelect = document.getElementById('taskAssignee');
    const selectedRole = roleSelect.value;
    
    if (!selectedRole) {
        assigneeSelect.innerHTML = '<option value="" disabled selected>Select Category First</option>';
        assigneeSelect.disabled = true;
        return;
    }
    
    try {
        const response = await fetch(`http://localhost:3000/api/employees/role/${selectedRole}`);
        const employees = await response.json();
        
        assigneeSelect.disabled = false;
        
        if (employees.length === 0) {
            assigneeSelect.innerHTML = '<option value="" disabled selected>No employees in this category</option>';
        } else {
            assigneeSelect.innerHTML = '<option value="" disabled selected>Select Employee</option>';
            employees.forEach(emp => {
                assigneeSelect.innerHTML += `<option value="${emp.email}">${emp.name}</option>`;
            });
        }
    } catch (error) {
        console.error('Error loading employees by role:', error);
    }
}

// ========================================
// Manager Salary Modal with AI Insights
// ========================================

async function viewEmployeeSalaryBreakdown() {
    const email = document.getElementById('detailEmail').textContent;
    
    try {
        // جلب بيانات الراتب
        const bonusResponse = await fetch(`http://localhost:3000/api/employees/${email}/bonus`);
        const bonusData = await bonusResponse.json();
        
        // جلب توصيات AI
        const insightsResponse = await fetch(`http://localhost:3000/api/ai/performance-insights/${email}`);
        const insightsData = await insightsResponse.json();
        
        // ملء بيانات الراتب
        document.getElementById('mgrModalBaseSalary').textContent = `OMR ${bonusData.bonus.base_salary.toFixed(2)}`;
        document.getElementById('mgrModalMonthlyBonus').textContent = `OMR ${bonusData.bonus.final_bonus.toFixed(2)}`;
        document.getElementById('mgrModalTotalSalary').textContent = `OMR ${bonusData.bonus.total_salary.toFixed(2)}`;
        document.getElementById('mgrModalPerformanceScore').textContent = `${bonusData.performance.performance_score}%`;
        
        document.getElementById('mgrModalCompletionRate').textContent = bonusData.performance.completion_rate + '%';
        document.getElementById('mgrModalOnTimeRate').textContent = bonusData.performance.on_time_rate + '%';
        document.getElementById('mgrModalQualityScore').textContent = bonusData.performance.quality_score + '%';
        document.getElementById('mgrModalDifficultyScore').textContent = bonusData.performance.difficulty_score + '%';
        
        document.getElementById('mgrCalcBaseSalary').textContent = `OMR ${bonusData.bonus.base_salary.toFixed(2)}`;
        document.getElementById('mgrCalcMaxBonus').textContent = `OMR ${bonusData.bonus.max_monthly_bonus.toFixed(2)}`;
        document.getElementById('mgrCalcPerformanceScore').textContent = bonusData.performance.performance_score + '%';
        document.getElementById('mgrCalcFinalBonus').textContent = `OMR ${bonusData.bonus.final_bonus.toFixed(2)}`;
        document.getElementById('mgrCalcTotalSalary').textContent = `OMR ${bonusData.bonus.total_salary.toFixed(2)}`;
        
        // ملء AI Insights
        let insightHTML = '';
        
        // Main Insight
        if (insightsData.insights && insightsData.insights.length > 0) {
            const mainInsight = insightsData.insights[0];
            insightHTML += `<div style="margin-bottom: 1rem;">
                <span style="font-size: 1.5rem;">${mainInsight.icon}</span>
                <strong style="color: ${mainInsight.type === 'excellent' ? '#22c55e' : mainInsight.type === 'good' ? '#06b6d4' : mainInsight.type === 'average' ? '#eab308' : '#ef4444'};">${mainInsight.title}</strong>
                <p style="margin: 0.5rem 0;">${mainInsight.message}</p>
            </div>`;
        }
        
        // Warnings
        if (insightsData.warnings && insightsData.warnings.length > 0) {
            insightHTML += `<div style="background: rgba(239, 68, 68, 0.1); padding: 1rem; border-radius: 8px; margin: 1rem 0; border-left: 3px solid #ef4444;">
                <strong style="color: #ef4444;">⚠️ Warnings:</strong>
                <ul style="margin: 0.5rem 0 0 1.5rem; color: var(--text-gray);">
                    ${insightsData.warnings.map(w => `<li>${w}</li>`).join('')}
                </ul>
            </div>`;
        }
        
        // Recommendations
        if (insightsData.recommendations && insightsData.recommendations.length > 0) {
            insightHTML += `<div style="background: rgba(34, 197, 94, 0.1); padding: 1rem; border-radius: 8px; margin-top: 1rem; border-left: 3px solid #22c55e;">
                <strong style="color: #22c55e;">💡 Recommendations:</strong>
                <ul style="margin: 0.5rem 0 0 1.5rem; color: var(--text-gray);">
                    ${insightsData.recommendations.map(r => `<li>${r}</li>`).join('')}
                </ul>
            </div>`;
        }
        
        document.getElementById('mgrSalaryInsight').innerHTML = insightHTML;
        
        // حفظ البيانات للتقرير
        window.currentEmployeeInsights = insightsData;
        window.currentEmployeeBonusData = bonusData;
        
        closeEmployeeDetailsModal();
        document.getElementById('managerSalaryModal').style.display = 'flex';
        
    } catch (error) {
        console.error('Error loading salary breakdown:', error);
        alert('Failed to load salary data');
    }
}

function closeManagerSalaryModal() {
    document.getElementById('managerSalaryModal').style.display = 'none';
}

// ========================================
// AI Analysis Modal (Using Python AI Service)
// ========================================

async function viewAIAnalysis() {
    const email = document.getElementById('detailEmail').textContent;
    
    closeEmployeeDetailsModal();
    document.getElementById('aiAnalysisModal').style.display = 'flex';
    
    // عرض رسالة تحميل
    document.getElementById('aiPerformanceScore').textContent = 'Loading...';
    document.getElementById('aiRecommendationText').textContent = 'AI is analyzing performance data...';
    
    try {
        // محاولة استخدام Python AI Service
        const aiAvailable = await checkAIService();
        let data;
        
        if (aiAvailable) {
            console.log('🤖 Using Python AI for employee analysis');
            const response = await fetch(`${AI_SERVICE_URL}/api/ai/employee-analysis/${email}`);
            data = await response.json();
            
            // ملء البيانات من Python AI
            document.getElementById('aiEmpName').textContent = data.employee.name;
            document.getElementById('aiEmpEmail').textContent = data.employee.email;
            document.getElementById('aiEmpRole').textContent = data.employee.role;
            
            document.getElementById('aiPerformanceScore').textContent = data.performance.score + '/100';
            document.getElementById('aiRating').textContent = data.performance.rating;
            document.getElementById('aiRatingEmoji').textContent = data.performance.emoji;
            
            document.getElementById('aiTotalTasks').textContent = data.tasks.total;
            document.getElementById('aiCompletedTasks').textContent = data.tasks.completed;
            document.getElementById('aiCompletionRate').textContent = data.performance.completion_rate + '%';
            document.getElementById('aiOnTimeRate').textContent = data.performance.on_time_rate + '%';
            document.getElementById('aiQualityScore').textContent = data.performance.quality_score + '%';
            document.getElementById('aiDifficultyPoints').textContent = data.performance.difficulty_score + '%';
            
            // Score Breakdown
            document.getElementById('aiBreakdownCompletion').textContent = Math.round(data.performance.completion_rate * 0.4) + ' pts';
            document.getElementById('aiBreakdownOnTime').textContent = Math.round(data.performance.on_time_rate * 0.25) + ' pts';
            document.getElementById('aiBreakdownQuality').textContent = Math.round(data.performance.quality_score * 0.2) + ' pts';
            document.getElementById('aiBreakdownDifficulty').textContent = Math.round(data.performance.difficulty_score * 0.15) + ' pts';
            
            // AI Recommendations من Python
            let recommendationText = '';
            
            if (data.ai_analysis.insights.length > 0) {
                recommendationText += '📊 Insights:\n';
                data.ai_analysis.insights.forEach(insight => {
                    recommendationText += '• ' + insight + '\n';
                });
                recommendationText += '\n';
            }
            
            if (data.ai_analysis.warnings.length > 0) {
                recommendationText += '⚠️ Warnings:\n';
                data.ai_analysis.warnings.forEach(warning => {
                    recommendationText += '• ' + warning + '\n';
                });
                recommendationText += '\n';
            }
            
            if (data.ai_analysis.recommendations.length > 0) {
                recommendationText += '💡 Recommendations:\n';
                data.ai_analysis.recommendations.forEach(rec => {
                    recommendationText += '• ' + rec + '\n';
                });
            }
            
            document.getElementById('aiRecommendationText').textContent = recommendationText;
            
            // حفظ البيانات
            window.currentEmployeeInsights = {
                employee: data.employee,
                performance: data.performance,
                tasks_summary: data.tasks,
                salary: data.salary,
                recommendations: data.ai_analysis.recommendations,
                warnings: data.ai_analysis.warnings
            };
            
        } else {
            // استخدام Node.js API كبديل
            console.log('📊 Using Node.js for AI analysis');
            const response = await fetch(`${NODE_API_URL}/api/ai/performance-insights/${email}`);
            data = await response.json();
            
            document.getElementById('aiEmpName').textContent = data.employee.name;
            document.getElementById('aiEmpEmail').textContent = data.employee.email;
            document.getElementById('aiEmpRole').textContent = data.employee.role;
            
            document.getElementById('aiPerformanceScore').textContent = data.performance.score + '/100';
            document.getElementById('aiRating').textContent = data.rating;
            
            let emoji = '📊';
            if (data.performance.score >= 90) emoji = '🌟';
            else if (data.performance.score >= 75) emoji = '👍';
            else if (data.performance.score >= 60) emoji = '📊';
            else emoji = '⚠️';
            document.getElementById('aiRatingEmoji').textContent = emoji;
            
            document.getElementById('aiTotalTasks').textContent = data.tasks_summary.total;
            document.getElementById('aiCompletedTasks').textContent = data.tasks_summary.completed;
            document.getElementById('aiCompletionRate').textContent = data.performance.completion_rate + '%';
            document.getElementById('aiOnTimeRate').textContent = data.performance.on_time_rate + '%';
            document.getElementById('aiQualityScore').textContent = data.performance.quality_score + '%';
            document.getElementById('aiDifficultyPoints').textContent = data.performance.difficulty_points;
            
            document.getElementById('aiBreakdownCompletion').textContent = Math.round(data.performance.completion_rate * 0.4) + ' pts';
            document.getElementById('aiBreakdownOnTime').textContent = Math.round(data.performance.on_time_rate * 0.25) + ' pts';
            document.getElementById('aiBreakdownQuality').textContent = Math.round(data.performance.quality_score * 0.2) + ' pts';
            document.getElementById('aiBreakdownDifficulty').textContent = Math.round((data.performance.difficulty_points / (data.tasks_summary.total * 2 || 1)) * 15) + ' pts';
            
            let recommendation = '';
            if (data.insights && data.insights.length > 0) {
                recommendation = data.insights[0].message + '\n\n';
            }
            if (data.recommendations && data.recommendations.length > 0) {
                recommendation += 'Recommendations:\n• ' + data.recommendations.join('\n• ');
            }
            document.getElementById('aiRecommendationText').textContent = recommendation;
            
            window.currentEmployeeInsights = data;
        }
        
        // جلب توقع الأداء من Python (إذا متاح)
        if (aiAvailable) {
            try {
                const predictionRes = await fetch(`${AI_SERVICE_URL}/api/ai/predict-performance/${email}`);
                const prediction = await predictionRes.json();
                
                if (prediction.prediction && prediction.prediction.trend) {
                    const currentText = document.getElementById('aiRecommendationText').textContent;
                    const trendEmoji = prediction.prediction.trend === 'improving' ? '📈' : 
                                       prediction.prediction.trend === 'declining' ? '📉' : '➡️';
                    
                    document.getElementById('aiRecommendationText').textContent = 
                        currentText + '\n\n' + trendEmoji + ' Performance Trend: ' + 
                        prediction.prediction.trend.toUpperCase() + '\n' +
                        prediction.prediction.message;
                }
            } catch (e) {
                console.log('Prediction not available');
            }
        }
        
    } catch (error) {
        console.error('Error loading AI analysis:', error);
        document.getElementById('aiPerformanceScore').textContent = 'Error';
        document.getElementById('aiRecommendationText').textContent = 'Failed to load AI analysis. Please try again.';
    }
}

function closeAIAnalysisModal() {
    document.getElementById('aiAnalysisModal').style.display = 'none';
}

// ========================================
// Monthly Summary - Enhanced with Python AI
// ========================================

async function loadMonthlySummary() {
    document.getElementById('monthlySummaryModal').style.display = 'flex';
    
    try {
        // استخدام Node.js مباشرة
        const response = await fetch('http://localhost:3000/api/reports/manager');
        
        if (!response.ok) {
            throw new Error(`HTTP error! status: ${response.status}`);
        }
        
        const report = await response.json();
        
        document.getElementById('reportPeriod').textContent = report.period;
        
        // بناء محتوى التقرير
        let html = '';
        
        // ==========================================
        // AI Insights Section (إذا متاح من Python)
        // ==========================================
        if (report.ai_analysis) {
            html += `<div style="margin-bottom: 2rem;">`;
            
            // Insights
            if (report.ai_analysis.insights && report.ai_analysis.insights.length > 0) {
                report.ai_analysis.insights.forEach(insight => {
                    html += `
                        <div style="background: linear-gradient(135deg, rgba(34, 197, 94, 0.1), rgba(6, 182, 212, 0.1)); padding: 1rem; border-radius: 12px; margin-bottom: 1rem; border-left: 4px solid #22c55e;">
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <span style="font-size: 1.5rem;">${insight.icon}</span>
                                <div>
                                    <strong style="color: var(--accent-green);">${insight.title}</strong>
                                    <p style="margin: 0.25rem 0 0 0; color: var(--text-gray);">${insight.message}</p>
                                </div>
                            </div>
                        </div>
                    `;
                });
            }
            
            // Warnings
            if (report.ai_analysis.warnings && report.ai_analysis.warnings.length > 0) {
                report.ai_analysis.warnings.forEach(warning => {
                    html += `
                        <div style="background: linear-gradient(135deg, rgba(239, 68, 68, 0.1), rgba(245, 87, 108, 0.1)); padding: 1rem; border-radius: 12px; margin-bottom: 1rem; border-left: 4px solid #ef4444;">
                            <div style="display: flex; align-items: center; gap: 0.5rem;">
                                <span style="font-size: 1.5rem;">${warning.icon}</span>
                                <div>
                                    <strong style="color: #ef4444;">${warning.title}</strong>
                                    <p style="margin: 0.25rem 0 0 0; color: var(--text-gray);">${warning.message}</p>
                                </div>
                            </div>
                        </div>
                    `;
                });
            }
            
            html += `</div>`;
        }
        
        // ==========================================
        // Statistics Cards
        // ==========================================
        const summary = report.summary || report.team_stats;
        html += `
            <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); gap: 1rem; margin-bottom: 2rem;">
                <div class="card" style="padding: 1.5rem; text-align: center; background: linear-gradient(135deg, rgba(102, 126, 234, 0.15), rgba(118, 75, 162, 0.1));">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">👥</div>
                    <div style="font-size: 2rem; font-weight: 700; color: var(--primary-light);">${summary.total_employees || report.total_employees}</div>
                    <div style="color: var(--text-gray); font-size: 0.85rem;">Employees</div>
                </div>
                <div class="card" style="padding: 1.5rem; text-align: center; background: linear-gradient(135deg, rgba(6, 182, 212, 0.15), rgba(8, 145, 178, 0.1));">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">📋</div>
                    <div style="font-size: 2rem; font-weight: 700; color: var(--accent-cyan);">${summary.total_tasks}</div>
                    <div style="color: var(--text-gray); font-size: 0.85rem;">Total Tasks</div>
                </div>
                <div class="card" style="padding: 1.5rem; text-align: center; background: linear-gradient(135deg, rgba(34, 197, 94, 0.15), rgba(22, 163, 74, 0.1));">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">✅</div>
                    <div style="font-size: 2rem; font-weight: 700; color: var(--accent-green);">${summary.completed_tasks}</div>
                    <div style="color: var(--text-gray); font-size: 0.85rem;">Completed</div>
                </div>
                <div class="card" style="padding: 1.5rem; text-align: center; background: linear-gradient(135deg, rgba(234, 179, 8, 0.15), rgba(202, 138, 4, 0.1));">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">⏳</div>
                    <div style="font-size: 2rem; font-weight: 700; color: #eab308;">${summary.pending_tasks}</div>
                    <div style="color: var(--text-gray); font-size: 0.85rem;">Pending</div>
                </div>
                <div class="card" style="padding: 1.5rem; text-align: center; background: linear-gradient(135deg, rgba(168, 85, 247, 0.15), rgba(124, 58, 237, 0.1));">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">📈</div>
                    <div style="font-size: 2rem; font-weight: 700; color: var(--accent-purple);">${(summary.average_performance ?? report.team_stats?.average_performance ?? 0).toFixed(1)}%</div>
                    <div style="color: var(--text-gray); font-size: 0.85rem;">Avg Performance</div>
                </div>
                <div class="card" style="padding: 1.5rem; text-align: center; background: linear-gradient(135deg, rgba(245, 87, 108, 0.15), rgba(250, 112, 154, 0.1));">
                    <div style="font-size: 2rem; margin-bottom: 0.5rem;">💰</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #f5576c;">OMR ${(report.financial?.total_payroll || 0).toLocaleString()}</div>
                    <div style="color: var(--text-gray); font-size: 0.85rem;">Total Payroll</div>
                </div>
            </div>
        `;
        
        // ==========================================
        // Top Performers & Needs Attention
        // ==========================================
        const highlights = report.highlights || {};
        const topPerformers = highlights.top_performers || report.top_performers || [];
        const needsAttention = highlights.needs_attention || report.needs_attention || [];
        
        html += `
            <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1.5rem; margin-bottom: 2rem;">
                <div class="card" style="padding: 1.5rem; background: linear-gradient(135deg, rgba(34, 197, 94, 0.1), rgba(6, 182, 212, 0.05));">
                    <h3 style="color: var(--accent-green); margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
                        <span style="font-size: 1.5rem;">🏆</span> Top Performers
                    </h3>
                    ${topPerformers.length > 0 ? topPerformers.map((p, i) => `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 8px; margin-bottom: 0.5rem;">
                            <div style="display: flex; align-items: center; gap: 0.75rem;">
                                <span style="font-size: 1.2rem;">${i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉'}</span>
                                <div>
                                    <div style="color: var(--text-white); font-weight: 600;">${p.name}</div>
                                    <div style="color: var(--text-gray); font-size: 0.8rem;">${p.role || ''}</div>
                                </div>
                            </div>
                            <span style="color: var(--accent-green); font-weight: 700; font-size: 1.1rem;">${(p.performance?.score ?? p.score ?? 0).toFixed(1)}%</span>
                        </div>
                    `).join('') : '<p style="color: var(--text-gray);">No top performers this month</p>'}
                </div>
                
                <div class="card" style="padding: 1.5rem; background: linear-gradient(135deg, rgba(239, 68, 68, 0.1), rgba(245, 87, 108, 0.05));">
                    <h3 style="color: #ef4444; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
                        <span style="font-size: 1.5rem;">⚠️</span> Needs Attention
                    </h3>
                    ${needsAttention.length > 0 ? needsAttention.map(p => `
                        <div style="display: flex; justify-content: space-between; align-items: center; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 8px; margin-bottom: 0.5rem;">
                            <div>
                                <div style="color: var(--text-white); font-weight: 600;">${p.name}</div>
                                <div style="color: var(--text-gray); font-size: 0.8rem;">${p.role || ''}</div>
                            </div>
                            <span style="color: #ef4444; font-weight: 700;">${(p.performance?.score ?? p.score ?? 0).toFixed(1)}%</span>
                        </div>
                    `).join('') : '<p style="color: var(--text-gray); text-align: center;">✨ All employees performing well!</p>'}
                </div>
            </div>
        `;
        
        // ==========================================
        // AI Recommendations
        // ==========================================
        if (report.ai_analysis?.recommendations && report.ai_analysis.recommendations.length > 0) {
            html += `
                <div class="card" style="padding: 1.5rem; margin-bottom: 2rem; background: linear-gradient(135deg, rgba(254, 225, 64, 0.1), rgba(250, 112, 154, 0.05)); border-left: 4px solid #fee140;">
                    <h3 style="color: #fee140; margin-bottom: 1rem; display: flex; align-items: center; gap: 0.5rem;">
                        <i class="fas fa-lightbulb"></i> AI Recommendations
                    </h3>
                    <div style="display: grid; gap: 0.75rem;">
                        ${report.ai_analysis.recommendations.map(rec => `
                            <div style="display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 8px;">
                                <span style="font-size: 1.2rem;">${rec.icon}</span>
                                <div>
                                    <div style="color: var(--text-white); font-weight: 600;">${rec.title}</div>
                                    <div style="color: var(--text-gray); font-size: 0.9rem;">${rec.message}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
        
        // ==========================================
        // Employee Details Table
        // ==========================================
        const employees = report.employees || [];
        html += `
            <h3 style="margin-bottom: 1rem; color: var(--accent-cyan); display: flex; align-items: center; gap: 0.5rem;">
                <i class="fas fa-users"></i> Employee Performance Details
            </h3>
            <div style="overflow-x: auto; border-radius: 12px; border: 1px solid var(--border-color);">
                <table style="width: 100%; border-collapse: collapse; min-width: 700px;">
                    <thead>
                        <tr style="background: linear-gradient(135deg, rgba(102, 126, 234, 0.3), rgba(118, 75, 162, 0.2));">
                            <th style="padding: 1rem; text-align: left; color: var(--text-white); font-weight: 600;">Employee</th>
                            <th style="padding: 1rem; text-align: center; color: var(--text-white); font-weight: 600;">Role</th>
                            <th style="padding: 1rem; text-align: center; color: var(--text-white); font-weight: 600;">Score</th>
                            <th style="padding: 1rem; text-align: center; color: var(--text-white); font-weight: 600;">Tasks</th>
                            <th style="padding: 1rem; text-align: right; color: var(--text-white); font-weight: 600;">Salary</th>
                            <th style="padding: 1rem; text-align: right; color: var(--text-white); font-weight: 600;">Bonus</th>
                            <th style="padding: 1rem; text-align: right; color: var(--text-white); font-weight: 600;">Total</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${employees.map((emp, index) => {
                            const perf = emp.performance || {};
                            const tasks = emp.tasks || {};
                            const salary = emp.salary || {};
                            const score = perf.score || emp.performance_score || 0;
                            
                            return `
                                <tr style="border-bottom: 1px solid var(--border-color); ${index % 2 === 0 ? 'background: rgba(0,0,0,0.1);' : ''}">
                                    <td style="padding: 1rem;">
                                        <div style="display: flex; align-items: center; gap: 0.75rem;">
                                            <div style="width: 40px; height: 40px; background: linear-gradient(135deg, #667eea, #764ba2); border-radius: 50%; display: flex; align-items: center; justify-content: center; color: white; font-weight: 600;">
                                                ${emp.name.charAt(0)}
                                            </div>
                                            <div>
                                                <div style="color: var(--text-white); font-weight: 600;">${emp.name}</div>
                                                <div style="color: var(--text-gray); font-size: 0.8rem;">${emp.email}</div>
                                            </div>
                                        </div>
                                    </td>
                                    <td style="padding: 1rem; text-align: center; color: var(--text-gray);">${emp.role}</td>
                                    <td style="padding: 1rem; text-align: center;">
                                        <span style="padding: 6px 14px; border-radius: 20px; font-size: 0.9rem; font-weight: 600; background: ${score >= 80 ? 'rgba(34, 197, 94, 0.2)' : score >= 60 ? 'rgba(234, 179, 8, 0.2)' : 'rgba(239, 68, 68, 0.2)'}; color: ${score >= 80 ? '#22c55e' : score >= 60 ? '#eab308' : '#ef4444'};">
                                            ${perf.emoji || ''} ${score}%
                                        </span>
                                    </td>
                                    <td style="padding: 1rem; text-align: center; color: var(--text-gray);">
                                        <span style="color: var(--accent-green);">${tasks.completed || 0}</span>/<span>${tasks.total || 0}</span>
                                    </td>
                                    <td style="padding: 1rem; text-align: right; color: var(--text-white);">OMR ${(salary.base || 0).toLocaleString()}</td>
                                    <td style="padding: 1rem; text-align: right; color: var(--accent-cyan);">OMR ${(salary.bonus || 0).toLocaleString()}</td>
                                    <td style="padding: 1rem; text-align: right; color: var(--accent-green); font-weight: 700;">OMR ${(salary.total || 0).toLocaleString()}</td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                    <tfoot>
                        <tr style="background: linear-gradient(135deg, rgba(34, 197, 94, 0.2), rgba(6, 182, 212, 0.1));">
                            <td colspan="4" style="padding: 1rem; color: var(--text-white); font-weight: 700;">Total Payroll</td>
                            <td style="padding: 1rem; text-align: right; color: var(--text-white); font-weight: 600;">OMR ${(report.financial?.total_base_salaries || 0).toLocaleString()}</td>
                            <td style="padding: 1rem; text-align: right; color: var(--accent-cyan); font-weight: 600;">OMR ${(report.financial?.total_bonuses || 0).toLocaleString()}</td>
                            <td style="padding: 1rem; text-align: right; color: var(--accent-green); font-weight: 700; font-size: 1.1rem;">OMR ${(report.financial?.total_payroll || 0).toLocaleString()}</td>
                        </tr>
                    </tfoot>
                </table>
            </div>
        `;
        
        document.getElementById('monthlySummaryContent').innerHTML = html;
        window.currentManagerReport = report;
        
    } catch (error) {
        console.error('Error loading monthly summary:', error);
        document.getElementById('monthlySummaryContent').innerHTML = `
            <div style="text-align: center; padding: 3rem;">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; color: #ef4444;"></i>
                <p style="color: #ef4444; margin-top: 1rem;">Failed to load report. Please try again.</p>
                <button onclick="loadMonthlySummary()" class="btn-primary" style="margin-top: 1rem;">
                    <i class="fas fa-redo"></i> Retry
                </button>
            </div>
        `;
    }
}

function printReport() {
    window.print();
}

async function downloadManagerReport() {
    if (!window.currentManagerReport) {
        alert('No report data available.');
        return;
    }
    
    const report = window.currentManagerReport;
    const summary = report.summary || report.team_stats;
    const employees = report.employees || [];
    
    let content = `
╔══════════════════════════════════════════════════════════════════════╗
║                    TASKGENIUS - MONTHLY TEAM REPORT                   ║
║                         ${report.period || report.month}                              ║
╚══════════════════════════════════════════════════════════════════════╝

Generated: ${new Date(report.generated_at).toLocaleString()}

═══════════════════════════════════════════════════════════════════════
                            EXECUTIVE SUMMARY
═══════════════════════════════════════════════════════════════════════

  📊 Total Employees:     ${summary.total_employees || report.total_employees}
  📋 Total Tasks:         ${summary.total_tasks}
  ✅ Completed Tasks:     ${summary.completed_tasks}
  ⏳ Pending Tasks:       ${summary.pending_tasks}
  📈 Avg Performance:     ${(summary.average_performance ?? report.team_stats?.average_performance ?? 0).toFixed(1)}%
  💰 Total Payroll:       OMR ${(report.financial?.total_payroll || 0).toLocaleString()}

═══════════════════════════════════════════════════════════════════════
                           FINANCIAL SUMMARY
═══════════════════════════════════════════════════════════════════════

  Base Salaries:         OMR ${(report.financial?.total_base_salaries || 0).toLocaleString()}
  Total Bonuses:         OMR ${(report.financial?.total_bonuses || 0).toLocaleString()}
  ─────────────────────────────────────────
  TOTAL PAYROLL:         OMR ${(report.financial?.total_payroll || 0).toLocaleString()}

`;

    // AI Insights
    if (report.ai_analysis) {
        content += `
═══════════════════════════════════════════════════════════════════════
                            AI INSIGHTS
═══════════════════════════════════════════════════════════════════════
`;
        if (report.ai_analysis.insights) {
            report.ai_analysis.insights.forEach(i => {
                content += `\n  ${i.icon} ${i.title}\n     ${i.message}\n`;
            });
        }
        if (report.ai_analysis.warnings) {
            report.ai_analysis.warnings.forEach(w => {
                content += `\n  ${w.icon} ${w.title}\n     ${w.message}\n`;
            });
        }
        if (report.ai_analysis.recommendations) {
            content += `\n  💡 RECOMMENDATIONS:\n`;
            report.ai_analysis.recommendations.forEach(r => {
                content += `     ${r.icon} ${r.title}: ${r.message}\n`;
            });
        }
    }

    // Employee Details
    content += `
═══════════════════════════════════════════════════════════════════════
                         EMPLOYEE DETAILS
═══════════════════════════════════════════════════════════════════════
`;
    employees.forEach((emp, i) => {
        const perf = emp.performance || {};
        const salary = emp.salary || {};
        const tasks = emp.tasks || {};
        content += `
  ${i + 1}. ${emp.name} (${emp.role})
     ├─ Performance: ${perf.score || emp.performance_score}% - ${perf.rating || ''}
     ├─ Tasks: ${tasks.completed || 0}/${tasks.total || 0} completed
     ├─ Base Salary: OMR ${(salary.base || 0).toLocaleString()}
     ├─ Bonus: OMR ${(salary.bonus || 0).toLocaleString()}
     └─ Total: OMR ${(salary.total || 0).toLocaleString()}
`;
    });

    content += `
═══════════════════════════════════════════════════════════════════════
                    Report generated by TaskGenius AI
═══════════════════════════════════════════════════════════════════════
`;

    // Download
    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Team_Report_${report.period || 'Monthly'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

function closeMonthlySummaryModal() {
    document.getElementById('monthlySummaryModal').style.display = 'none';
}

// ========================================
// Download Reports
// ========================================

function downloadEmployeeReport() {
    if (!window.currentEmployeeInsights) {
        alert('No employee data available. Please view employee details first.');
        return;
    }
    
    const data = window.currentEmployeeInsights;
    const bonus = window.currentEmployeeBonusData;
    
    // إنشاء محتوى التقرير
    let reportContent = `
TASKGENIUS - EMPLOYEE PERFORMANCE REPORT
==========================================
Generated: ${new Date().toLocaleString()}

EMPLOYEE INFORMATION
--------------------
Name: ${data.employee.name}
Email: ${data.employee.email}
Role: ${data.employee.role}
Base Salary: OMR ${data.employee.base_salary.toFixed(2)}

PERFORMANCE METRICS
-------------------
Overall Score: ${data.performance.score}%
Rating: ${data.rating}
Completion Rate: ${data.performance.completion_rate}%
On-Time Delivery: ${data.performance.on_time_rate}%
Quality Score: ${data.performance.quality_score}%
Difficulty Points: ${data.performance.difficulty_points}

TASKS SUMMARY
-------------
Total Tasks: ${data.tasks_summary.total}
Completed: ${data.tasks_summary.completed}
Pending: ${data.tasks_summary.pending}
On-Time: ${data.tasks_summary.on_time}
Late: ${data.tasks_summary.late}
With Attachments: ${data.tasks_summary.with_attachments}

SALARY BREAKDOWN
----------------
Base Salary: OMR ${data.salary.base.toFixed(2)}
Max Bonus (20%): OMR ${data.salary.max_bonus.toFixed(2)}
Suggested Bonus: OMR ${data.salary.suggested_bonus.toFixed(2)}
Total Suggested Salary: OMR ${data.salary.total_suggested.toFixed(2)}

AI RECOMMENDATIONS
------------------
${data.recommendations ? data.recommendations.join('\n• ') : 'No recommendations'}

WARNINGS
--------
${data.warnings && data.warnings.length > 0 ? data.warnings.join('\n• ') : 'No warnings'}

==========================================
Report generated by TaskGenius AI System
    `;
    
    // تحميل كملف نصي
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Employee_Report_${data.employee.name.replace(/\s/g, '_')}_${new Date().toISOString().split('T')[0]}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

function downloadMonthlySummary() {
    if (!window.currentMonthlySummary) {
        alert('No summary data available.');
        return;
    }
    
    const summary = window.currentMonthlySummary;
    
    let reportContent = `
TASKGENIUS - MONTHLY TEAM REPORT
================================
${summary.month}
Generated: ${new Date(summary.generated_at).toLocaleString()}

TEAM OVERVIEW
-------------
Total Employees: ${summary.total_employees}
Total Tasks: ${summary.team_stats.total_tasks}
Completed Tasks: ${summary.team_stats.completed_tasks}
Pending Tasks: ${summary.team_stats.pending_tasks}
Average Performance: ${(summary.team_stats?.average_performance ?? 0).toFixed(1)}%

FINANCIAL SUMMARY
-----------------
Total Base Salaries: OMR ${summary.team_stats.total_salaries.toFixed(2)}
Total Bonuses: OMR ${summary.team_stats.total_bonuses.toFixed(2)}
Total Payroll: OMR ${(summary.team_stats.total_salaries + summary.team_stats.total_bonuses).toFixed(2)}

TOP PERFORMERS
--------------
${summary.top_performers.map(p => `${p.name}: ${p.score}%`).join('\n') || 'No top performers'}

NEEDS ATTENTION
---------------
${summary.needs_attention.map(p => `${p.name}: ${p.score}%`).join('\n') || 'All employees performing well'}

EMPLOYEE DETAILS
----------------
${summary.employees.map(emp => `
${emp.name} (${emp.role})
  Performance: ${emp.performance_score}% - ${emp.rating}
  Tasks: ${emp.tasks.completed}/${emp.tasks.total} completed
  Completion Rate: ${emp.metrics.completion_rate}%
  On-Time Rate: ${emp.metrics.on_time_rate}%
  Quality Score: ${emp.metrics.quality_score}%
  Base Salary: OMR ${emp.salary.base.toFixed(2)}
  Bonus: OMR ${emp.salary.bonus.toFixed(2)}
  Total: OMR ${emp.salary.total.toFixed(2)}
`).join('\n')}

================================
Report generated by TaskGenius AI System
    `;
    
    const blob = new Blob([reportContent], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Monthly_Report_${summary.month.replace(/\s/g, '_')}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}

// ========================================
// إعداد النماذج
// ========================================

function setupForms() {
    const addEmployeeForm = document.getElementById('addEmployeeForm');
    if (addEmployeeForm) {
        addEmployeeForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const data = {
                name: document.getElementById('empName').value,
                email: document.getElementById('empEmail').value,
                password: document.getElementById('empPassword').value,
                role: document.getElementById('empRole').value,
                salary: parseFloat(document.getElementById('empSalary').value)
            };
            
            try {
                const response = await fetch('http://localhost:3000/api/employees', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(data)
                });
                
                const result = await response.json();
                
                if (response.ok) {
                    alert('✅ Employee added successfully!');
                    addEmployeeForm.reset();
                    closeEmployeeModal();
                    loadTeamData();
                    loadDashboardStats();
                } else {
                    alert('Error: ' + (result.error || 'Failed to add employee'));
                }
            } catch (error) {
                console.error('Error adding employee:', error);
                alert('Failed to add employee.');
            }
        });
    }
    
    const taskForm = document.getElementById('taskForm');
    if (taskForm) {
        taskForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = new FormData();
            formData.append('title', document.getElementById('taskTitle').value);
            formData.append('description', document.getElementById('taskDescription').value);
            formData.append('task_role', document.getElementById('taskRole').value);
            formData.append('assigned_to', document.getElementById('taskAssignee').value);
            formData.append('due_date', document.getElementById('taskDeadline').value);
            formData.append('priority', document.getElementById('taskPriority').value);
            formData.append('difficulty', document.getElementById('taskDifficulty').value);
            
            const fileInput = document.getElementById('taskAttachment');
            if (fileInput.files[0]) {
                formData.append('attachment', fileInput.files[0]);
            }
            
            try {
                const response = await fetch('http://localhost:3000/api/tasks', {
                    method: 'POST',
                    body: formData
                });
                
                if (response.ok) {
                    alert('✅ Task created successfully!');
                    taskForm.reset();
                    closeTaskModal();
                    loadAllTasks();
                    loadDashboardStats();
                }
            } catch (error) {
                console.error('Error creating task:', error);
                alert('Failed to create task');
            }
        });
    }
}

// ========================================
// إدارة النوافذ المنبثقة
// ========================================

function openTaskModal() {
    document.getElementById('taskModal').style.display = 'flex';
    const today = new Date().toISOString().split('T')[0];
    document.getElementById('taskDeadline').setAttribute('min', today);
    
    // إعادة تعيين AI boxes
    document.getElementById('aiRecommendationBox').style.display = 'none';
    document.getElementById('workloadWarningBox').style.display = 'none';
}

function closeTaskModal() {
    document.getElementById('taskModal').style.display = 'none';
}

function openEmployeeModal() {
    document.getElementById('employeeModal').style.display = 'flex';
}

function closeEmployeeModal() {
    document.getElementById('employeeModal').style.display = 'none';
}

// --- دالة التبديل بين الأقسام ---
function switchTab(targetId, element) {
    const sections = document.querySelectorAll('.view-section');
    sections.forEach(section => section.classList.remove('active'));

    const target = document.getElementById(targetId);
    if (target) target.classList.add('active');

    const navItems = document.querySelectorAll('.nav-item');
    navItems.forEach(item => item.classList.remove('active'));
    element.classList.add('active');

    if (targetId === 'myTasks') {
        loadEmployeeTasks();
    } else if (targetId === 'team') {
        loadTeamData();
    } else if (targetId === 'tasks') {
        loadAllTasks();
    } else if (targetId === 'dashboard') {
        loadDashboardStats();
    } else if (targetId === 'analytics') {
        loadAnalytics();
    }
}

// ========================================
// Analytics & Charts
// ========================================

let chartInstances = {};

// ثابت لعنوان خدمة AI
const AI_SERVICE_URL = 'http://localhost:5000';
const NODE_API_URL = 'http://localhost:3000';

// دالة للتحقق من توفر خدمة AI
async function checkAIService() {
    try {
        const response = await fetch(`${AI_SERVICE_URL}/api/ai/health`);
        return response.ok;
    } catch {
        return false;
    }
}

async function loadAnalytics() {
    try {
        // محاولة استخدام Python AI Service أولاً
        const aiAvailable = await checkAIService();
        
        let analyticsData;
        
        if (aiAvailable) {
            console.log('🤖 Using Python AI Service for analytics');
            const response = await fetch(`${AI_SERVICE_URL}/api/ai/team-analytics`);
            analyticsData = await response.json();
            
            // تحديث الإحصائيات من Python AI
            document.getElementById('analyticsTotalTasks').textContent = analyticsData.summary.total_tasks;
            document.getElementById('analyticsCompleted').textContent = analyticsData.summary.completed_tasks;
            document.getElementById('analyticsPending').textContent = analyticsData.summary.pending_tasks;
            document.getElementById('analyticsEmployees').textContent = analyticsData.summary.total_employees;
            
            // إنشاء الرسوم البيانية من بيانات Python
            createTaskStatusChart(analyticsData.summary.completed_tasks, analyticsData.summary.pending_tasks);
            createTasksByRoleChartFromAI(analyticsData.distributions.tasks_by_role);
            createEmployeePerformanceChartFromAI(analyticsData.employees);
            createPriorityChartFromAI(analyticsData.distributions.tasks_by_priority);
            createSalaryChartFromAI(analyticsData.employees);
            
        } else {
            console.log('📊 Using Node.js API for analytics (AI Service not available)');
            // استخدام Node.js API كبديل
            const [tasksRes, employeesRes, summaryRes] = await Promise.all([
                fetch(`${NODE_API_URL}/api/tasks`),
                fetch(`${NODE_API_URL}/api/employees`),
                fetch(`${NODE_API_URL}/api/ai/monthly-summary`)
            ]);
            
            const tasks = await tasksRes.json();
            const employees = await employeesRes.json();
            const summary = await summaryRes.json();
            
            const completedTasks = tasks.filter(t => t.status === 'completed').length;
            const pendingTasks = tasks.filter(t => t.status === 'pending').length;
            
            document.getElementById('analyticsTotalTasks').textContent = tasks.length;
            document.getElementById('analyticsCompleted').textContent = completedTasks;
            document.getElementById('analyticsPending').textContent = pendingTasks;
            document.getElementById('analyticsEmployees').textContent = employees.length;
            
            createTaskStatusChart(completedTasks, pendingTasks);
            createTasksByRoleChart(tasks);
            createEmployeePerformanceChart(summary.employees);
            createPriorityChart(tasks);
            createSalaryChart(summary.employees);
        }
        
    } catch (error) {
        console.error('Error loading analytics:', error);
    }
}

// دوال الرسوم البيانية من Python AI
function createTasksByRoleChartFromAI(tasksByRole) {
    const ctx = document.getElementById('tasksByRoleChart');
    if (!ctx) return;
    
    const labels = Object.keys(tasksByRole);
    const data = Object.values(tasksByRole);
    
    if (chartInstances.tasksByRole) {
        chartInstances.tasksByRole.destroy();
    }
    
    chartInstances.tasksByRole = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Tasks',
                data: data,
                backgroundColor: [
                    'rgba(102, 126, 234, 0.8)',
                    'rgba(6, 182, 212, 0.8)',
                    'rgba(168, 85, 247, 0.8)',
                    'rgba(245, 87, 108, 0.8)',
                    'rgba(34, 197, 94, 0.8)'
                ],
                borderColor: [
                    'rgba(102, 126, 234, 1)',
                    'rgba(6, 182, 212, 1)',
                    'rgba(168, 85, 247, 1)',
                    'rgba(245, 87, 108, 1)',
                    'rgba(34, 197, 94, 1)'
                ],
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                y: { beginAtZero: true, ticks: { color: '#a0a0a0' }, grid: { color: 'rgba(255,255,255,0.1)' } },
                x: { ticks: { color: '#a0a0a0' }, grid: { display: false } }
            }
        }
    });
}

function createEmployeePerformanceChartFromAI(employees) {
    const ctx = document.getElementById('employeePerformanceChart');
    if (!ctx || !employees || employees.length === 0) return;
    
    const labels = employees.map(e => e.name);
    const scores = employees.map(e => e.performance_score);
    
    const colors = scores.map(score => {
        if (score >= 80) return 'rgba(34, 197, 94, 0.8)';
        if (score >= 60) return 'rgba(234, 179, 8, 0.8)';
        return 'rgba(239, 68, 68, 0.8)';
    });
    
    if (chartInstances.employeePerformance) {
        chartInstances.employeePerformance.destroy();
    }
    
    chartInstances.employeePerformance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Performance Score',
                data: scores,
                backgroundColor: colors,
                borderColor: colors.map(c => c.replace('0.8', '1')),
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { beginAtZero: true, max: 100, ticks: { color: '#a0a0a0', callback: value => value + '%' }, grid: { color: 'rgba(255,255,255,0.1)' } },
                y: { ticks: { color: '#a0a0a0' }, grid: { display: false } }
            }
        }
    });
}

function createPriorityChartFromAI(priorityData) {
    const ctx = document.getElementById('priorityChart');
    if (!ctx) return;
    
    if (chartInstances.priority) {
        chartInstances.priority.destroy();
    }
    
    chartInstances.priority = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['🔴 High', '🟡 Medium', '🟢 Low'],
            datasets: [{
                data: [priorityData.high || 0, priorityData.medium || 0, priorityData.low || 0],
                backgroundColor: ['rgba(239, 68, 68, 0.8)', 'rgba(234, 179, 8, 0.8)', 'rgba(34, 197, 94, 0.8)'],
                borderColor: ['rgba(239, 68, 68, 1)', 'rgba(234, 179, 8, 1)', 'rgba(34, 197, 94, 1)'],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom', labels: { color: '#a0a0a0', padding: 20, font: { size: 12 } } } }
        }
    });
}

function createSalaryChartFromAI(employees) {
    const ctx = document.getElementById('salaryChart');
    if (!ctx || !employees || employees.length === 0) return;
    
    const labels = employees.map(e => e.name);
    const baseSalaries = employees.map(e => e.base_salary);
    const bonuses = employees.map(e => e.bonus);
    
    if (chartInstances.salary) {
        chartInstances.salary.destroy();
    }
    
    chartInstances.salary = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Base Salary',
                    data: baseSalaries,
                    backgroundColor: 'rgba(102, 126, 234, 0.8)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2,
                    borderRadius: 4
                },
                {
                    label: 'Bonus',
                    data: bonuses,
                    backgroundColor: 'rgba(34, 197, 94, 0.8)',
                    borderColor: 'rgba(34, 197, 94, 1)',
                    borderWidth: 2,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'top', labels: { color: '#a0a0a0', padding: 20, font: { size: 12 } } } },
            scales: {
                y: { beginAtZero: true, stacked: true, ticks: { color: '#a0a0a0', callback: value => 'OMR ' + value.toLocaleString() }, grid: { color: 'rgba(255,255,255,0.1)' } },
                x: { stacked: true, ticks: { color: '#a0a0a0' }, grid: { display: false } }
            }
        }
    });
}

// 1. رسم بياني لحالة المهام (Doughnut)
function createTaskStatusChart(completed, pending) {
    const ctx = document.getElementById('taskStatusChart');
    if (!ctx) return;
    
    // تدمير الرسم القديم إن وجد
    if (chartInstances.taskStatus) {
        chartInstances.taskStatus.destroy();
    }
    
    chartInstances.taskStatus = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: ['Completed', 'Pending'],
            datasets: [{
                data: [completed, pending],
                backgroundColor: [
                    'rgba(34, 197, 94, 0.8)',
                    'rgba(234, 179, 8, 0.8)'
                ],
                borderColor: [
                    'rgba(34, 197, 94, 1)',
                    'rgba(234, 179, 8, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#a0a0a0',
                        padding: 20,
                        font: { size: 12 }
                    }
                }
            }
        }
    });
}

// 2. رسم بياني للمهام حسب التصنيف (Bar)
function createTasksByRoleChart(tasks) {
    const ctx = document.getElementById('tasksByRoleChart');
    if (!ctx) return;
    
    // حساب المهام لكل تصنيف
    const roleCount = {};
    tasks.forEach(task => {
        const role = task.task_role || 'Other';
        roleCount[role] = (roleCount[role] || 0) + 1;
    });
    
    const labels = Object.keys(roleCount);
    const data = Object.values(roleCount);
    
    if (chartInstances.tasksByRole) {
        chartInstances.tasksByRole.destroy();
    }
    
    chartInstances.tasksByRole = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Tasks',
                data: data,
                backgroundColor: [
                    'rgba(102, 126, 234, 0.8)',
                    'rgba(6, 182, 212, 0.8)',
                    'rgba(168, 85, 247, 0.8)',
                    'rgba(245, 87, 108, 0.8)',
                    'rgba(34, 197, 94, 0.8)'
                ],
                borderColor: [
                    'rgba(102, 126, 234, 1)',
                    'rgba(6, 182, 212, 1)',
                    'rgba(168, 85, 247, 1)',
                    'rgba(245, 87, 108, 1)',
                    'rgba(34, 197, 94, 1)'
                ],
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    ticks: { color: '#a0a0a0' },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                x: {
                    ticks: { color: '#a0a0a0' },
                    grid: { display: false }
                }
            }
        }
    });
}

// 3. رسم بياني لأداء الموظفين (Horizontal Bar)
function createEmployeePerformanceChart(employees) {
    const ctx = document.getElementById('employeePerformanceChart');
    if (!ctx) return;
    
    if (!employees || employees.length === 0) {
        return;
    }
    
    const labels = employees.map(e => e.name);
    const scores = employees.map(e => e.performance_score);
    
    // ألوان بناءً على الأداء
    const colors = scores.map(score => {
        if (score >= 80) return 'rgba(34, 197, 94, 0.8)';
        if (score >= 60) return 'rgba(234, 179, 8, 0.8)';
        return 'rgba(239, 68, 68, 0.8)';
    });
    
    if (chartInstances.employeePerformance) {
        chartInstances.employeePerformance.destroy();
    }
    
    chartInstances.employeePerformance = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [{
                label: 'Performance Score',
                data: scores,
                backgroundColor: colors,
                borderColor: colors.map(c => c.replace('0.8', '1')),
                borderWidth: 2,
                borderRadius: 8
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: { display: false }
            },
            scales: {
                x: {
                    beginAtZero: true,
                    max: 100,
                    ticks: { 
                        color: '#a0a0a0',
                        callback: value => value + '%'
                    },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                y: {
                    ticks: { color: '#a0a0a0' },
                    grid: { display: false }
                }
            }
        }
    });
}

// 4. رسم بياني للأولوية (Pie)
function createPriorityChart(tasks) {
    const ctx = document.getElementById('priorityChart');
    if (!ctx) return;
    
    const priorityCount = { high: 0, medium: 0, low: 0 };
    tasks.forEach(task => {
        const priority = task.priority || 'medium';
        priorityCount[priority]++;
    });
    
    if (chartInstances.priority) {
        chartInstances.priority.destroy();
    }
    
    chartInstances.priority = new Chart(ctx, {
        type: 'pie',
        data: {
            labels: ['🔴 High', '🟡 Medium', '🟢 Low'],
            datasets: [{
                data: [priorityCount.high, priorityCount.medium, priorityCount.low],
                backgroundColor: [
                    'rgba(239, 68, 68, 0.8)',
                    'rgba(234, 179, 8, 0.8)',
                    'rgba(34, 197, 94, 0.8)'
                ],
                borderColor: [
                    'rgba(239, 68, 68, 1)',
                    'rgba(234, 179, 8, 1)',
                    'rgba(34, 197, 94, 1)'
                ],
                borderWidth: 2
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        color: '#a0a0a0',
                        padding: 20,
                        font: { size: 12 }
                    }
                }
            }
        }
    });
}

// 5. رسم بياني للرواتب والمكافآت (Stacked Bar)
function createSalaryChart(employees) {
    const ctx = document.getElementById('salaryChart');
    if (!ctx) return;
    
    if (!employees || employees.length === 0) {
        return;
    }
    
    const labels = employees.map(e => e.name);
    const baseSalaries = employees.map(e => e.salary.base);
    const bonuses = employees.map(e => e.salary.bonus);
    
    if (chartInstances.salary) {
        chartInstances.salary.destroy();
    }
    
    chartInstances.salary = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels,
            datasets: [
                {
                    label: 'Base Salary',
                    data: baseSalaries,
                    backgroundColor: 'rgba(102, 126, 234, 0.8)',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 2,
                    borderRadius: 4
                },
                {
                    label: 'Bonus',
                    data: bonuses,
                    backgroundColor: 'rgba(34, 197, 94, 0.8)',
                    borderColor: 'rgba(34, 197, 94, 1)',
                    borderWidth: 2,
                    borderRadius: 4
                }
            ]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                    labels: {
                        color: '#a0a0a0',
                        padding: 20,
                        font: { size: 12 }
                    }
                }
            },
            scales: {
                y: {
                    beginAtZero: true,
                    stacked: true,
                    ticks: { 
                        color: '#a0a0a0',
                        callback: value => 'OMR ' + value.toLocaleString()
                    },
                    grid: { color: 'rgba(255,255,255,0.1)' }
                },
                x: {
                    stacked: true,
                    ticks: { color: '#a0a0a0' },
                    grid: { display: false }
                }
            }
        }
    });
}

// --- تسجيل الخروج ---
function logout(event) {
    if (event) event.preventDefault();
    const confirmLogout = confirm('Are you sure you want to logout?');
    if (confirmLogout) {
        localStorage.clear();
        window.location.href = 'Login.html';
    }
}

// --- وظائف مساعدة ---
function getPriorityIcon(priority) {
    switch(priority) {
        case 'low': return '🟢';
        case 'medium': return '🟡';
        case 'high': return '🔴';
        default: return '';
    }
}

function getInitials(email) {
    const name = email.split('@')[0];
    return name.substring(0, 2).toUpperCase();
}

// إغلاق النوافذ عند النقر خارجها
window.onclick = function(event) {
    if (event.target.classList.contains('modal-overlay')) {
        event.target.style.display = 'none';
    }
}

// ========================================
// Employee Salary Functions (للموظف)
// ========================================

async function loadEmployeeBonus() {
    const userEmail = localStorage.getItem('userEmail');
    if (!userEmail) return;
    
    try {
        const response = await fetch(`http://localhost:3000/api/employees/${userEmail}/bonus`);
        if (!response.ok) {
            console.error('Bonus API returned error:', response.status);
            return;
        }
        const data = await response.json();
        
        const currencySymbol = 'OMR';
        
        if (document.getElementById('empBaseSalarySmall')) {
            document.getElementById('empBaseSalarySmall').textContent = `${currencySymbol} ${data.bonus.base_salary.toFixed(2)}`;
        }
        if (document.getElementById('empMonthlyBonusSmall')) {
            document.getElementById('empMonthlyBonusSmall').textContent = `${currencySymbol} ${data.bonus.final_bonus.toFixed(2)}`;
        }
        if (document.getElementById('empTotalSalary')) {
            document.getElementById('empTotalSalary').textContent = `${currencySymbol} ${data.bonus.total_salary.toFixed(2)}`;
        }
        if (document.getElementById('empPerformanceScoreSmall')) {
            document.getElementById('empPerformanceScoreSmall').textContent = `${data.performance.performance_score}%`;
        }
        
        window.currentBonusData = data;
        
        // تحميل AI Tips و Upcoming Deadlines
        loadAITips(data);
        loadUpcomingDeadlines();
        
    } catch (error) {
        console.error('Error loading bonus:', error);
    }
}

// دالة توليد AI Tips بناءً على الأداء
function loadAITips(data) {
    const tips = [];
    const perf = data.performance;
    
    // نصيحة حسب معدل الإنجاز
    if (perf.completion_rate < 50) {
        tips.push("Focus on completing pending tasks to boost your score!");
    } else if (perf.completion_rate < 80) {
        tips.push("Great progress! Complete a few more tasks to reach excellence.");
    } else {
        tips.push("Excellent completion rate! Keep up the great work! 🌟");
    }
    
    // نصيحة حسب التسليم في الوقت
    if (perf.on_time_rate < 70) {
        tips.push("Try to submit tasks before deadlines for better bonus.");
    } else if (perf.on_time_rate < 90) {
        tips.push("Good timing! A bit more punctuality will maximize your bonus.");
    } else {
        tips.push("Perfect timing! Your punctuality is outstanding! ⏰");
    }
    
    // نصيحة حسب الجودة
    if (perf.quality_score < 50) {
        tips.push("Upload work files with tasks to increase quality score.");
    } else if (perf.quality_score < 80) {
        tips.push("Add documentation to more tasks for higher quality points.");
    } else {
        tips.push("Top quality! Your documentation is exemplary! ⭐");
    }
    
    // تحديث العناصر
    if (document.getElementById('aiTip1')) {
        document.getElementById('aiTip1').textContent = tips[0] || '';
    }
    if (document.getElementById('aiTip2')) {
        document.getElementById('aiTip2').textContent = tips[1] || '';
    }
    if (document.getElementById('aiTip3')) {
        document.getElementById('aiTip3').textContent = tips[2] || '';
    }
}

// دالة تحميل Upcoming Deadlines
async function loadUpcomingDeadlines() {
    const userEmail = localStorage.getItem('userEmail');
    if (!userEmail) return;
    
    try {
        const response = await fetch(`http://localhost:3000/api/tasks/employee/${userEmail}/pending`);
        const tasks = await response.json();
        
        const container = document.getElementById('upcomingDeadlinesList');
        if (!container) return;
        
        if (tasks.length === 0) {
            container.innerHTML = `
                <div style="text-align: center; padding: 1rem; color: var(--accent-green);">
                    <i class="fas fa-check-circle" style="font-size: 1.5rem; margin-bottom: 0.5rem; display: block;"></i>
                    <span>No pending deadlines! 🎉</span>
                </div>
            `;
            return;
        }
        
        // ترتيب المهام حسب الموعد
        tasks.sort((a, b) => new Date(a.due_date) - new Date(b.due_date));
        
        // عرض أقرب 3 مواعيد
        const upcomingTasks = tasks.slice(0, 3);
        
        let html = '';
        const today = new Date();
        
        upcomingTasks.forEach(task => {
            const dueDate = new Date(task.due_date);
            const diffDays = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
            
            let statusColor, statusIcon, statusText;
            
            if (diffDays < 0) {
                statusColor = '#ef4444';
                statusIcon = '🚨';
                statusText = `${Math.abs(diffDays)} days overdue`;
            } else if (diffDays === 0) {
                statusColor = '#f59e0b';
                statusIcon = '⚠️';
                statusText = 'Due today!';
            } else if (diffDays === 1) {
                statusColor = '#f59e0b';
                statusIcon = '⏰';
                statusText = 'Due tomorrow';
            } else if (diffDays <= 3) {
                statusColor = '#eab308';
                statusIcon = '📅';
                statusText = `${diffDays} days left`;
            } else {
                statusColor = '#22c55e';
                statusIcon = '✅';
                statusText = `${diffDays} days left`;
            }
            
            html += `
                <div style="display: flex; align-items: center; gap: 0.6rem; padding: 0.5rem; margin-bottom: 0.5rem; background: rgba(255,255,255,0.05); border-radius: 8px; border-left: 3px solid ${statusColor};">
                    <span style="font-size: 1.1rem;">${statusIcon}</span>
                    <div style="flex: 1; min-width: 0;">
                        <div style="color: var(--text-white); font-size: 0.8rem; font-weight: 500; white-space: nowrap; overflow: hidden; text-overflow: ellipsis;">${task.title}</div>
                        <div style="color: ${statusColor}; font-size: 0.7rem;">${statusText}</div>
                    </div>
                </div>
            `;
        });
        
        if (tasks.length > 3) {
            html += `
                <div style="text-align: center; margin-top: 0.5rem;">
                    <span style="color: var(--text-gray); font-size: 0.7rem;">+${tasks.length - 3} more tasks</span>
                </div>
            `;
        }
        
        container.innerHTML = html;
        
    } catch (error) {
        console.error('Error loading deadlines:', error);
        const container = document.getElementById('upcomingDeadlinesList');
        if (container) {
            container.innerHTML = `<div style="color: var(--text-gray); text-align: center;">Failed to load</div>`;
        }
    }
}

async function viewSalaryBreakdown() {
    if (!window.currentBonusData) {
        alert('Salary data not loaded yet.');
        return;
    }
    
    const data = window.currentBonusData;
    const userEmail = localStorage.getItem('userEmail');
    
    // تحديد العملة من الراتب المخزن
    const currencySymbol = 'OMR';
    
    // البيانات الأساسية
    document.getElementById('modalBaseSalary').textContent = `${currencySymbol} ${data.bonus.base_salary.toFixed(2)}`;
    document.getElementById('modalMonthlyBonus').textContent = `${currencySymbol} ${data.bonus.final_bonus.toFixed(2)}`;
    document.getElementById('modalTotalSalary').textContent = `${currencySymbol} ${data.bonus.total_salary.toFixed(2)}`;
    document.getElementById('modalPerformanceScore').textContent = `${data.performance.performance_score}%`;
    
    document.getElementById('modalCompletionRate').textContent = data.performance.completion_rate + '%';
    document.getElementById('modalOnTimeRate').textContent = data.performance.on_time_rate + '%';
    document.getElementById('modalQualityScore').textContent = data.performance.quality_score + '%';
    document.getElementById('modalDifficultyScore').textContent = data.performance.difficulty_score + '%';
    
    document.getElementById('calcBaseSalary').textContent = `${currencySymbol} ${data.bonus.base_salary.toFixed(2)}`;
    document.getElementById('calcMaxBonus').textContent = `${currencySymbol} ${data.bonus.max_monthly_bonus.toFixed(2)}`;
    document.getElementById('calcPerformanceScore').textContent = data.performance.performance_score + '%';
    document.getElementById('calcFinalBonus').textContent = `${currencySymbol} ${data.bonus.final_bonus.toFixed(2)}`;
    document.getElementById('calcTotalSalary').textContent = `${currencySymbol} ${data.bonus.total_salary.toFixed(2)}`;
    
    // تحديث اسم الشهر الحالي
    const currentMonth = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
    document.getElementById('currentMonthName').textContent = currentMonth;
    
    // ✅ تحديث الملخص الشهري فوراً من بيانات المكافأة المتاحة
    if (data.tasks_summary) {
        document.getElementById('summaryTotalTasks').textContent = data.tasks_summary.total_tasks || 0;
        document.getElementById('summaryCompleted').textContent = data.tasks_summary.completed_tasks || 0;
        document.getElementById('summaryPending').textContent = data.tasks_summary.pending_tasks || 0;
        // حساب المتأخرة: نستخدمها من tasks_summary إن وجدت
        const overdue = data.tasks_summary.overdue_tasks || 0;
        document.getElementById('summaryOverdue').textContent = overdue;
    }
    
    document.getElementById('salaryBreakdownModal').style.display = 'flex';
    
    // ✅ تحميل التحليل AI فوراً بدون انتظار fetch المهام
    await loadAIPerformanceAnalysis(userEmail, data, null);
    
    // جلب بيانات إضافية للميزات الجديدة (تحديث إضافي)
    await loadSalaryModalEnhancements(userEmail, data);
}

// تحميل الميزات الإضافية للـ modal
async function loadSalaryModalEnhancements(email, bonusData) {
    try {
        // جلب بيانات المهام
        let tasks = [];
        let completedTasks = [];
        let pendingTasks = [];
        let overdueTasks = [];
        
        try {
            const tasksResponse = await fetch(`http://localhost:3000/api/tasks/employee/${email}`);
            if (tasksResponse.ok) {
                tasks = await tasksResponse.json();
                
                const today = new Date();
                completedTasks = tasks.filter(t => t.status === 'completed');
                pendingTasks = tasks.filter(t => t.status === 'pending');
                overdueTasks = pendingTasks.filter(t => new Date(t.due_date) < today);
                
                // ✅ تحديث الملخص الشهري بالبيانات الحقيقية
                document.getElementById('summaryTotalTasks').textContent = tasks.length;
                document.getElementById('summaryCompleted').textContent = completedTasks.length;
                document.getElementById('summaryPending').textContent = pendingTasks.length;
                document.getElementById('summaryOverdue').textContent = overdueTasks.length;
            }
        } catch (taskErr) {
            console.log('Tasks fetch failed, using bonus data for summary:', taskErr);
            // ✅ fallback: استخدام بيانات tasks_summary من bonus API
            if (bonusData.tasks_summary) {
                document.getElementById('summaryTotalTasks').textContent = bonusData.tasks_summary.total_tasks || 0;
                document.getElementById('summaryCompleted').textContent = bonusData.tasks_summary.completed_tasks || 0;
                document.getElementById('summaryPending').textContent = bonusData.tasks_summary.pending_tasks || 0;
                document.getElementById('summaryOverdue').textContent = bonusData.tasks_summary.overdue_tasks || 0;
            }
        }
        
        // 2️⃣ تنبيه الأداء المنخفض
        const performanceScore = bonusData.performance.performance_score;
        const alertBox = document.getElementById('performanceAlertBox');
        
        if (performanceScore < 60) {
            // أداء منخفض - تحذير أحمر
            alertBox.style.display = 'block';
            alertBox.style.background = 'rgba(239, 68, 68, 0.15)';
            alertBox.style.borderColor = '#ef4444';
            document.getElementById('alertIcon').textContent = '⚠️';
            document.getElementById('alertTitle').textContent = 'Performance Needs Improvement';
            document.getElementById('alertTitle').style.color = '#ef4444';
            document.getElementById('alertMessage').textContent = `Your current score is ${performanceScore}%. This affects your bonus significantly.`;
            
            // توصيات للتحسين
            let recommendations = [];
            if (bonusData.performance.completion_rate < 60) {
                recommendations.push('📋 Focus on completing pending tasks');
            }
            if (bonusData.performance.on_time_rate < 60) {
                recommendations.push('⏰ Prioritize meeting deadlines');
            }
            if (bonusData.performance.quality_score < 50) {
                recommendations.push('📎 Attach deliverables to your tasks');
            }
            if (overdueTasks.length > 0) {
                recommendations.push(`🚨 Complete ${overdueTasks.length} overdue task(s) immediately`);
            }
            
            document.getElementById('alertRecommendations').innerHTML = recommendations.map(r => 
                `<div style="background: rgba(239, 68, 68, 0.2); padding: 6px 12px; border-radius: 6px; margin-top: 4px; font-size: 0.85rem; color: #fca5a5;">
                    ${r}
                </div>`
            ).join('');
            
        } else if (performanceScore < 75) {
            // أداء متوسط - تنبيه أصفر
            alertBox.style.display = 'block';
            alertBox.style.background = 'rgba(234, 179, 8, 0.15)';
            alertBox.style.borderColor = '#eab308';
            document.getElementById('alertIcon').textContent = '📊';
            document.getElementById('alertTitle').textContent = 'Room for Improvement';
            document.getElementById('alertTitle').style.color = '#eab308';
            document.getElementById('alertMessage').textContent = `Your score is ${performanceScore}%. A little effort can boost your bonus!`;
            
            let tips = [];
            if (bonusData.performance.completion_rate < 80) tips.push('✅ Complete more tasks to reach 80%+');
            if (bonusData.performance.on_time_rate < 80) tips.push('⏰ Improve deadline adherence');
            
            document.getElementById('alertRecommendations').innerHTML = tips.map(t => 
                `<div style="background: rgba(234, 179, 8, 0.2); padding: 6px 12px; border-radius: 6px; margin-top: 4px; font-size: 0.85rem; color: #fde047;">
                    ${t}
                </div>`
            ).join('');
            
        } else if (performanceScore >= 90) {
            // أداء ممتاز - تهنئة خضراء
            alertBox.style.display = 'block';
            alertBox.style.background = 'rgba(34, 197, 94, 0.15)';
            alertBox.style.borderColor = '#22c55e';
            document.getElementById('alertIcon').textContent = '🌟';
            document.getElementById('alertTitle').textContent = 'Excellent Performance!';
            document.getElementById('alertTitle').style.color = '#22c55e';
            document.getElementById('alertMessage').textContent = `Outstanding! Your score is ${performanceScore}%. You're earning maximum bonus.`;
            document.getElementById('alertRecommendations').innerHTML = `
                <div style="background: rgba(34, 197, 94, 0.2); padding: 6px 12px; border-radius: 6px; margin-top: 4px; font-size: 0.85rem; color: #86efac;">
                    🏆 Keep up the great work! Consider mentoring others.
                </div>
            `;
        } else {
            alertBox.style.display = 'none';
        }
        
        // 3️⃣ تحليل الأداء AI
        await loadAIPerformanceAnalysis(email, bonusData, tasks);
        
        // 4️⃣ تحديث النصائح الشخصية
        updatePersonalizedTips(bonusData, tasks, overdueTasks);
        
    } catch (error) {
        console.error('Error loading enhancements:', error);
    }
}

// تحليل الأداء بالذكاء الاصطناعي
async function loadAIPerformanceAnalysis(email, bonusData, tasks) {
    const analysisContent = document.getElementById('aiAnalysisContent');
    if (!analysisContent) return;
    
    try {
        let analysis = null;
        let source = 'Node.js';
        
        // محاولة Python أولاً
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 3000);
            
            const pythonResponse = await fetch(`http://localhost:5000/api/ai/employee-analysis/${email}`, {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            
            if (pythonResponse.ok) {
                const pythonData = await pythonResponse.json();
                // التحقق من صحة البيانات المرجعة
                if (pythonData && (pythonData.insights || pythonData.recommendations || pythonData.analysis)) {
                    analysis = pythonData;
                    // دعم أشكال مختلفة من الاستجابة
                    if (pythonData.analysis && !pythonData.insights) {
                        analysis.insights = pythonData.analysis.insights || pythonData.analysis.strengths || [];
                        analysis.recommendations = pythonData.analysis.recommendations || pythonData.analysis.improvements || [];
                    }
                    source = 'Python AI 🐍';
                }
            }
        } catch (e) {
            console.log('Python AI not available for analysis:', e.message);
        }
        
        // إذا فشل Python، نبني التحليل محلياً
        if (!analysis || (!analysis.insights?.length && !analysis.recommendations?.length)) {
            const score = bonusData.performance.performance_score;
            const completionRate = bonusData.performance.completion_rate;
            const onTimeRate = bonusData.performance.on_time_rate;
            const qualityScore = bonusData.performance.quality_score;
            const difficultyScore = bonusData.performance.difficulty_score;
            
            analysis = {
                insights: [],
                recommendations: []
            };
            
            // ✅ تحليل شامل - يعمل حتى عندما تكون القيم 0
            if (score >= 90) {
                analysis.insights.push({ icon: '🌟', text: `Outstanding! You are a top performer with ${score}% score.` });
            } else if (score >= 75) {
                analysis.insights.push({ icon: '👍', text: `Strong performance: ${score}%. Keep up the great work!` });
            } else if (score >= 60) {
                analysis.insights.push({ icon: '📊', text: `Average performance: ${score}%. There's room to grow!` });
            } else if (score > 0) {
                analysis.insights.push({ icon: '⚠️', text: `Performance score: ${score}%. Let's work on improving it.` });
            } else {
                // ✅ حالة score = 0
                analysis.insights.push({ icon: '🚀', text: 'Welcome! Complete your first tasks to start building your performance score.' });
                analysis.recommendations.push({ icon: '📋', text: 'Start by completing assigned tasks on time to earn bonus rewards.' });
                analysis.recommendations.push({ icon: '📎', text: 'Attach your work deliverables to tasks for quality bonus points.' });
                analysis.recommendations.push({ icon: '⭐', text: 'Take on challenging tasks to earn higher difficulty bonus.' });
            }
            
            // ✅ إضافة تحليل تفصيلي فقط عند وجود بيانات
            if (score > 0) {
                if (completionRate >= 80) {
                    analysis.insights.push({ icon: '✅', text: `Excellent completion rate: ${completionRate}%!` });
                } else if (completionRate > 0) {
                    analysis.recommendations.push({ icon: '📋', text: `Completion rate is ${completionRate}%. Aim for 80%+ to maximize bonus.` });
                }
                
                if (onTimeRate >= 80) {
                    analysis.insights.push({ icon: '⏰', text: `Great time management: ${onTimeRate}% on-time delivery!` });
                } else if (onTimeRate > 0) {
                    analysis.recommendations.push({ icon: '📅', text: `On-time rate is ${onTimeRate}%. Plan tasks early to meet deadlines.` });
                }
                
                if (qualityScore >= 70) {
                    analysis.insights.push({ icon: '⭐', text: `Good documentation quality: ${qualityScore}%!` });
                } else if (qualityScore > 0) {
                    analysis.recommendations.push({ icon: '📎', text: `Quality score is ${qualityScore}%. Attach work files to boost it.` });
                } else {
                    analysis.recommendations.push({ icon: '📎', text: 'Attach your work files to completed tasks to boost quality score by 20%.' });
                }
                
                if (difficultyScore >= 70) {
                    analysis.insights.push({ icon: '🔥', text: `Great difficulty bonus: ${difficultyScore}%! You tackle challenging tasks.` });
                } else if (difficultyScore > 0) {
                    analysis.recommendations.push({ icon: '💪', text: `Difficulty score is ${difficultyScore}%. Take on harder tasks for more bonus.` });
                }
            }
            
            source = 'AI Analysis 🤖';
        }
        
        // عرض التحليل
        let html = `<div style="font-size: 0.8rem; color: var(--text-gray); margin-bottom: 1rem;">Source: ${source}</div>`;
        
        if (analysis.insights && analysis.insights.length > 0) {
            html += `<div style="margin-bottom: 1rem;">
                <div style="color: var(--accent-green); font-weight: 600; margin-bottom: 0.5rem;">💪 Strengths</div>
                ${analysis.insights.map(i => `
                    <div style="display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem; background: rgba(34, 197, 94, 0.1); border-radius: 6px; margin-bottom: 0.25rem;">
                        <span>${i.icon || '✓'}</span>
                        <span style="color: var(--text-gray);">${i.text || i.message || i}</span>
                    </div>
                `).join('')}
            </div>`;
        }
        
        if (analysis.recommendations && analysis.recommendations.length > 0) {
            html += `<div>
                <div style="color: var(--accent-cyan); font-weight: 600; margin-bottom: 0.5rem;">📈 Recommendations</div>
                ${analysis.recommendations.map(r => `
                    <div style="display: flex; align-items: center; gap: 0.5rem; padding: 0.5rem; background: rgba(6, 182, 212, 0.1); border-radius: 6px; margin-bottom: 0.25rem;">
                        <span>${r.icon || '→'}</span>
                        <span style="color: var(--text-gray);">${r.text || r.message || r}</span>
                    </div>
                `).join('')}
            </div>`;
        }
        
        if (!analysis.insights?.length && !analysis.recommendations?.length) {
            html += `<div style="text-align: center; color: var(--text-gray);">Keep working hard! 💪</div>`;
        }
        
        analysisContent.innerHTML = html;
        
    } catch (error) {
        console.error('Error loading AI analysis:', error);
        analysisContent.innerHTML = `
            <div style="color: var(--text-gray); text-align: center; padding: 1rem;">
                <i class="fas fa-exclamation-triangle" style="color: var(--accent-yellow); margin-bottom: 0.5rem; display: block;"></i>
                Analysis temporarily unavailable. Your performance data is still tracked.
            </div>`;
    }
}

// تحديث النصائح الشخصية
function updatePersonalizedTips(bonusData, tasks, overdueTasks) {
    const tipsContent = document.getElementById('tipsContent');
    const score = bonusData.performance.performance_score;
    
    let tips = [];
    
    // نصائح بناءً على الأداء
    if (bonusData.performance.completion_rate < 70) {
        tips.push({
            icon: '📋',
            text: 'Complete more tasks',
            detail: `Your completion rate is ${bonusData.performance.completion_rate}%. Aim for 80%+ to maximize bonus.`
        });
    }
    
    if (bonusData.performance.on_time_rate < 70) {
        tips.push({
            icon: '⏰',
            text: 'Meet deadlines',
            detail: `Your on-time delivery is ${bonusData.performance.on_time_rate}%. Try to deliver tasks before due dates.`
        });
    }
    
    if (bonusData.performance.quality_score < 50) {
        tips.push({
            icon: '📎',
            text: 'Attach deliverables',
            detail: 'Upload your work files to tasks to improve quality score by 20%.'
        });
    }
    
    if (overdueTasks.length > 0) {
        tips.push({
            icon: '🚨',
            text: `Complete ${overdueTasks.length} overdue tasks`,
            detail: 'Overdue tasks significantly impact your performance score.',
            urgent: true
        });
    }
    
    // نصائح إيجابية للأداء الجيد
    if (score >= 80) {
        tips.push({
            icon: '🌟',
            text: 'Maintain excellence',
            detail: 'You\'re doing great! Consider taking on harder tasks for more challenge.'
        });
    }
    
    if (tips.length === 0) {
        tips.push({
            icon: '💪',
            text: 'Keep up the good work',
            detail: 'You\'re on the right track. Continue delivering quality work on time.'
        });
    }
    
    tipsContent.innerHTML = tips.map(tip => `
        <div style="display: flex; align-items: flex-start; gap: 0.75rem; padding: 0.75rem; 
                    background: ${tip.urgent ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255,255,255,0.05)'}; 
                    border-radius: 8px; margin-bottom: 0.5rem;
                    border-left: 3px solid ${tip.urgent ? '#ef4444' : 'var(--accent-yellow)'};">
            <span style="font-size: 1.5rem;">${tip.icon}</span>
            <div>
                <div style="color: var(--text-white); font-weight: 600;">${tip.text}</div>
                <div style="color: var(--text-gray); font-size: 0.85rem;">${tip.detail}</div>
            </div>
        </div>
    `).join('');
}

function closeSalaryBreakdownModal() {
    document.getElementById('salaryBreakdownModal').style.display = 'none';
}

// ========================================
// Employee Monthly Report
// ========================================

async function loadEmployeeMonthlyReport() {
    const userEmail = localStorage.getItem('userEmail');
    if (!userEmail) {
        alert('Please login first');
        return;
    }
    
    closeSalaryBreakdownModal();
    document.getElementById('employeeReportModal').style.display = 'flex';
    
    try {
        let report = null;
        let usedService = 'Node.js';
        
        // محاولة استخدام Python AI أولاً (Port 5000)
        try {
            const controller = new AbortController();
            const timeoutId = setTimeout(() => controller.abort(), 2000);
            
            const pythonResponse = await fetch(`http://localhost:5000/api/ai/employee-monthly-report/${userEmail}`, {
                signal: controller.signal
            });
            clearTimeout(timeoutId);
            
            if (pythonResponse.ok) {
                report = await pythonResponse.json();
                usedService = 'Python AI 🐍';
                console.log('✅ Using Python AI Service');
            }
        } catch (pythonError) {
            console.log('⚠️ Python AI not available, trying Node.js...');
        }
        
        // إذا فشل Python، استخدم Node.js (Port 3000)
        if (!report) {
            const nodeResponse = await fetch(`http://localhost:3000/api/reports/employee/${userEmail}`);
            if (!nodeResponse.ok) {
                throw new Error(`HTTP error! status: ${nodeResponse.status}`);
            }
            report = await nodeResponse.json();
            usedService = 'Node.js 📦';
            console.log('✅ Using Node.js API');
        }
        
        if (report.error) {
            throw new Error(report.error);
        }
        
        document.getElementById('empReportPeriod').textContent = report.period + ` (${usedService})`;
        
        const perf = report.performance || {};
        const tasks = report.tasks_summary || {};
        const salary = report.salary || {};
        const analysis = report.analysis || {};
        
        let html = `
            <!-- Performance Score -->
            <div style="background: linear-gradient(135deg, rgba(168, 85, 247, 0.2), rgba(124, 58, 237, 0.1)); padding: 2rem; border-radius: 16px; text-align: center; margin-bottom: 2rem;">
                <div style="font-size: 3.5rem;">${perf.emoji || '📊'}</div>
                <div style="font-size: 3rem; font-weight: 800; color: ${perf.color || '#a855f7'};">${perf.overall_score || 0}%</div>
                <div style="font-size: 1.1rem; color: var(--text-white);">${perf.rating || 'Performance'}</div>
            </div>
            
            <!-- Stats -->
            <div style="display: grid; grid-template-columns: repeat(4, 1fr); gap: 1rem; margin-bottom: 2rem;">
                <div class="card" style="padding: 1rem; text-align: center;">
                    <div style="font-size: 1.5rem;">📋</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: var(--accent-cyan);">${tasks.total || 0}</div>
                    <div style="font-size: 0.75rem; color: var(--text-gray);">Total</div>
                </div>
                <div class="card" style="padding: 1rem; text-align: center;">
                    <div style="font-size: 1.5rem;">✅</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: var(--accent-green);">${tasks.completed || 0}</div>
                    <div style="font-size: 0.75rem; color: var(--text-gray);">Done</div>
                </div>
                <div class="card" style="padding: 1rem; text-align: center;">
                    <div style="font-size: 1.5rem;">⏳</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #eab308;">${tasks.pending || 0}</div>
                    <div style="font-size: 0.75rem; color: var(--text-gray);">Pending</div>
                </div>
                <div class="card" style="padding: 1rem; text-align: center;">
                    <div style="font-size: 1.5rem;">🚨</div>
                    <div style="font-size: 1.5rem; font-weight: 700; color: #ef4444;">${tasks.overdue || 0}</div>
                    <div style="font-size: 0.75rem; color: var(--text-gray);">Overdue</div>
                </div>
            </div>
            
            <!-- Performance Metrics -->
            <div class="card" style="padding: 1.5rem; margin-bottom: 1.5rem;">
                <h3 style="margin-bottom: 1rem; color: var(--accent-cyan);"><i class="fas fa-chart-bar"></i> Performance Metrics</h3>
                <div style="display: grid; gap: 1rem;">
                    <div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.3rem;">
                            <span style="color: var(--text-gray);">✅ Completion Rate</span>
                            <span style="color: var(--accent-green); font-weight: 600;">${perf.completion_rate || 0}%</span>
                        </div>
                        <div style="background: rgba(255,255,255,0.1); border-radius: 10px; height: 10px;">
                            <div style="background: linear-gradient(90deg, #22c55e, #16a34a); width: ${perf.completion_rate || 0}%; height: 100%; border-radius: 10px;"></div>
                        </div>
                    </div>
                    <div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.3rem;">
                            <span style="color: var(--text-gray);">⏰ On-Time Delivery</span>
                            <span style="color: var(--accent-cyan); font-weight: 600;">${perf.on_time_rate || 0}%</span>
                        </div>
                        <div style="background: rgba(255,255,255,0.1); border-radius: 10px; height: 10px;">
                            <div style="background: linear-gradient(90deg, #06b6d4, #0891b2); width: ${perf.on_time_rate || 0}%; height: 100%; border-radius: 10px;"></div>
                        </div>
                    </div>
                    <div>
                        <div style="display: flex; justify-content: space-between; margin-bottom: 0.3rem;">
                            <span style="color: var(--text-gray);">⭐ Quality Score</span>
                            <span style="color: var(--accent-purple); font-weight: 600;">${perf.quality_score || 0}%</span>
                        </div>
                        <div style="background: rgba(255,255,255,0.1); border-radius: 10px; height: 10px;">
                            <div style="background: linear-gradient(90deg, #a855f7, #7c3aed); width: ${perf.quality_score || 0}%; height: 100%; border-radius: 10px;"></div>
                        </div>
                    </div>
                </div>
            </div>
            
            <!-- Salary Summary -->
            <div class="card" style="padding: 1.5rem; margin-bottom: 1.5rem; background: linear-gradient(135deg, rgba(34, 197, 94, 0.1), rgba(6, 182, 212, 0.05));">
                <h3 style="margin-bottom: 1rem; color: var(--accent-green);"><i class="fas fa-wallet"></i> Salary Summary</h3>
                <div style="display: grid; grid-template-columns: repeat(3, 1fr); gap: 1rem; text-align: center;">
                    <div>
                        <div style="color: var(--text-gray); font-size: 0.85rem;">Base Salary</div>
                        <div style="color: var(--text-white); font-size: 1.3rem; font-weight: 700;">OMR ${(salary.base || 0).toLocaleString()}</div>
                    </div>
                    <div>
                        <div style="color: var(--text-gray); font-size: 0.85rem;">Bonus Earned</div>
                        <div style="color: var(--accent-cyan); font-size: 1.3rem; font-weight: 700;">OMR ${(salary.earned_bonus || 0).toLocaleString()}</div>
                    </div>
                    <div>
                        <div style="color: var(--text-gray); font-size: 0.85rem;">Total</div>
                        <div style="color: var(--accent-green); font-size: 1.5rem; font-weight: 800;">OMR ${(salary.total || 0).toLocaleString()}</div>
                    </div>
                </div>
            </div>
        `;
        
        // Strengths & Weaknesses
        if ((analysis.strengths && analysis.strengths.length > 0) || (analysis.weaknesses && analysis.weaknesses.length > 0)) {
            html += `<div style="display: grid; grid-template-columns: 1fr 1fr; gap: 1rem; margin-bottom: 1.5rem;">`;
            
            if (analysis.strengths && analysis.strengths.length > 0) {
                html += `
                    <div class="card" style="padding: 1rem; background: rgba(34, 197, 94, 0.1);">
                        <h4 style="color: #22c55e; margin-bottom: 0.75rem;">💪 Strengths</h4>
                        ${analysis.strengths.map(s => `
                            <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                                <span>${s.icon}</span>
                                <div>
                                    <div style="color: var(--text-white); font-size: 0.9rem;">${s.title}</div>
                                    <div style="color: var(--text-gray); font-size: 0.75rem;">${s.value}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            if (analysis.weaknesses && analysis.weaknesses.length > 0) {
                html += `
                    <div class="card" style="padding: 1rem; background: rgba(239, 68, 68, 0.1);">
                        <h4 style="color: #ef4444; margin-bottom: 0.75rem;">📈 Areas to Improve</h4>
                        ${analysis.weaknesses.map(w => `
                            <div style="display: flex; align-items: center; gap: 0.5rem; margin-bottom: 0.5rem;">
                                <span>${w.icon}</span>
                                <div>
                                    <div style="color: var(--text-white); font-size: 0.9rem;">${w.title}</div>
                                    <div style="color: var(--text-gray); font-size: 0.75rem;">${w.description}</div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                `;
            }
            
            html += `</div>`;
        }
        
        // AI Tips
        if (analysis.tips && analysis.tips.length > 0) {
            html += `
                <div class="card" style="padding: 1.5rem; background: linear-gradient(135deg, rgba(254, 225, 64, 0.1), rgba(250, 112, 154, 0.05)); border-left: 4px solid #fee140;">
                    <h3 style="color: #fee140; margin-bottom: 1rem;"><i class="fas fa-lightbulb"></i> AI Tips For You</h3>
                    ${analysis.tips.map(tip => `
                        <div style="display: flex; align-items: flex-start; gap: 0.75rem; margin-bottom: 0.75rem;">
                            <span style="font-size: 1.2rem;">${tip.icon}</span>
                            <p style="color: var(--text-gray); margin: 0;">${tip.message}</p>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        // Goals
        if (analysis.goals && analysis.goals.length > 0) {
            html += `
                <div class="card" style="padding: 1.5rem; margin-top: 1.5rem;">
                    <h3 style="color: var(--accent-cyan); margin-bottom: 1rem;"><i class="fas fa-bullseye"></i> Goals for Next Month</h3>
                    ${analysis.goals.map((goal, i) => `
                        <div style="display: flex; align-items: center; gap: 0.75rem; padding: 0.75rem; background: rgba(0,0,0,0.2); border-radius: 8px; margin-bottom: 0.5rem;">
                            <span style="background: var(--primary); color: white; width: 28px; height: 28px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-size: 0.8rem; font-weight: 600;">${i + 1}</span>
                            <span style="color: var(--text-white);">${goal}</span>
                        </div>
                    `).join('')}
                </div>
            `;
        }
        
        document.getElementById('employeeReportContent').innerHTML = html;
        window.currentEmployeeReport = report;
        
    } catch (error) {
        console.error('Error loading employee report:', error);
        document.getElementById('employeeReportContent').innerHTML = `
            <div style="text-align: center; padding: 3rem;">
                <i class="fas fa-exclamation-triangle" style="font-size: 3rem; color: #ef4444;"></i>
                <p style="color: #ef4444; margin-top: 1rem;">Failed to load report: ${error.message}</p>
                <p style="color: var(--text-gray); margin-top: 0.5rem;">Make sure Node.js server is running on port 3000</p>
                <button onclick="loadEmployeeMonthlyReport()" class="btn-primary" style="margin-top: 1rem;">
                    <i class="fas fa-redo"></i> Retry
                </button>
            </div>
        `;
    }
}

function closeEmployeeReportModal() {
    document.getElementById('employeeReportModal').style.display = 'none';
}

async function downloadEmployeeMonthlyReport() {
    if (!window.currentEmployeeReport) {
        alert('No report data available.');
        return;
    }
    
    const report = window.currentEmployeeReport;
    const emp = report.employee || {};
    const perf = report.performance || {};
    const tasks = report.tasks_summary || {};
    const salary = report.salary || {};
    const analysis = report.analysis || {};
    
    let content = `
╔══════════════════════════════════════════════════════════════════════╗
║                TASKGENIUS - PERSONAL MONTHLY REPORT                   ║
║                         ${report.period}                               ║
╚══════════════════════════════════════════════════════════════════════╝

Employee: ${emp.name}
Email: ${emp.email}
Role: ${emp.role || 'Employee'}
Generated: ${new Date().toLocaleString()}

═══════════════════════════════════════════════════════════════════════
                         PERFORMANCE SUMMARY
═══════════════════════════════════════════════════════════════════════

  ${perf.emoji || '📊'} Overall Score: ${perf.overall_score || 0}% - ${perf.rating || ''}

  ✅ Completion Rate:    ${perf.completion_rate || 0}%
  ⏰ On-Time Delivery:   ${perf.on_time_rate || 0}%
  ⭐ Quality Score:      ${perf.quality_score || 0}%
  🔥 Difficulty Score:   ${perf.difficulty_score || 0}%

═══════════════════════════════════════════════════════════════════════
                            TASKS SUMMARY
═══════════════════════════════════════════════════════════════════════

  📋 Total Tasks:     ${tasks.total || 0}
  ✅ Completed:       ${tasks.completed || 0}
  ⏳ Pending:         ${tasks.pending || 0}
  🚨 Overdue:         ${tasks.overdue || 0}

═══════════════════════════════════════════════════════════════════════
                           SALARY DETAILS
═══════════════════════════════════════════════════════════════════════

  💼 Base Salary:     OMR ${(salary.base || 0).toLocaleString()}
  🎁 Bonus Earned:    OMR ${(salary.earned_bonus || 0).toLocaleString()}
  ─────────────────────────────────────────
  💵 TOTAL SALARY:    OMR ${(salary.total || 0).toLocaleString()}

`;

    if (analysis.strengths?.length > 0) {
        content += `
═══════════════════════════════════════════════════════════════════════
                            STRENGTHS
═══════════════════════════════════════════════════════════════════════
`;
        analysis.strengths.forEach(s => {
            content += `  ${s.icon} ${s.title}: ${s.value}\n`;
        });
    }

    if (analysis.tips?.length > 0) {
        content += `
═══════════════════════════════════════════════════════════════════════
                          AI TIPS FOR YOU
═══════════════════════════════════════════════════════════════════════
`;
        analysis.tips.forEach(t => {
            content += `  ${t.icon} ${t.message}\n`;
        });
    }

    if (analysis.goals?.length > 0) {
        content += `
═══════════════════════════════════════════════════════════════════════
                       GOALS FOR NEXT MONTH
═══════════════════════════════════════════════════════════════════════
`;
        analysis.goals.forEach((g, i) => {
            content += `  ${i + 1}. ${g}\n`;
        });
    }

    content += `
═══════════════════════════════════════════════════════════════════════
                    Report generated by TaskGenius AI
═══════════════════════════════════════════════════════════════════════
`;

    const blob = new Blob([content], { type: 'text/plain' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `My_Report_${report.period || 'Monthly'}.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    window.URL.revokeObjectURL(url);
}