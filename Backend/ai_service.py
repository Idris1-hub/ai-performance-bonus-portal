"""
TaskGenius AI Service
=====================
خدمة الذكاء الاصطناعي لنظام إدارة المهام
تعمل على Port 5000

المتطلبات:
pip install flask flask-cors mysql-connector-python
"""

from flask import Flask, jsonify, request
from flask_cors import CORS
import mysql.connector
from datetime import datetime, timedelta
import json

app = Flask(__name__)
CORS(app)

# ==========================================
# إعدادات قاعدة البيانات
# ==========================================

DB_CONFIG = {
    'host': '127.0.0.1',
    'user': 'root',
    'password': '123456',
    'database': 'task_genius_db',
    'port': 3306
}

def get_db_connection():
    """إنشاء اتصال بقاعدة البيانات"""
    try:
        conn = mysql.connector.connect(**DB_CONFIG)
        return conn
    except mysql.connector.Error as err:
        print(f"Database Error: {err}")
        return None

# ==========================================
# دوال مساعدة
# ==========================================

def calculate_performance_score(tasks):
    """حساب نقاط الأداء الشاملة"""
    if not tasks:
        return {
            'completion_rate': 0,
            'on_time_rate': 0,
            'quality_score': 0,
            'difficulty_score': 0,
            'overall_score': 0
        }
    
    total = len(tasks)
    completed = [t for t in tasks if t['status'] == 'completed']
    completed_count = len(completed)
    
    # معدل الإنجاز (40%)
    completion_rate = (completed_count / total) * 100 if total > 0 else 0
    
    # معدل التسليم في الوقت (25%)
    on_time_count = 0
    for task in completed:
        if task['completed_at'] and task['due_date']:
            due_date = task['due_date']
            completed_date = task['completed_at'].date() if hasattr(task['completed_at'], 'date') else task['completed_at']
            if isinstance(due_date, datetime):
                due_date = due_date.date()
            if completed_date <= due_date:
                on_time_count += 1
    
    on_time_rate = (on_time_count / completed_count) * 100 if completed_count > 0 else 0
    
    # نقاط الجودة (20%)
    quality_count = len([t for t in completed if t.get('employee_attachment')])
    quality_score = (quality_count / completed_count) * 100 if completed_count > 0 else 0
    
    # نقاط الصعوبة (15%)
    difficulty_map = {'easy': 1, 'medium': 2, 'hard': 3}
    difficulty_points = sum(difficulty_map.get(t.get('difficulty', 'medium'), 2) for t in completed)
    max_points = sum(difficulty_map.get(t.get('difficulty', 'medium'), 2) for t in tasks)
    difficulty_score = (difficulty_points / max_points) * 100 if max_points > 0 else 0
    
    # النقاط الإجمالية
    overall_score = (
        completion_rate * 0.40 +
        on_time_rate * 0.25 +
        quality_score * 0.20 +
        difficulty_score * 0.15
    )
    
    return {
        'completion_rate': round(completion_rate, 1),
        'on_time_rate': round(on_time_rate, 1),
        'quality_score': round(quality_score, 1),
        'difficulty_score': round(difficulty_score, 1),
        'overall_score': round(overall_score, 1)
    }

def get_performance_rating(score):
    """تحديد تصنيف الأداء"""
    if score >= 90:
        return {'rating': 'Excellent', 'emoji': '🌟', 'color': '#22c55e'}
    elif score >= 75:
        return {'rating': 'Good', 'emoji': '👍', 'color': '#06b6d4'}
    elif score >= 60:
        return {'rating': 'Average', 'emoji': '📊', 'color': '#eab308'}
    else:
        return {'rating': 'Needs Improvement', 'emoji': '⚠️', 'color': '#ef4444'}

def generate_ai_recommendations(performance, tasks_summary):
    """توليد توصيات AI ذكية"""
    recommendations = []
    warnings = []
    insights = []
    
    score = performance['overall_score']
    
    # تحليل معدل الإنجاز
    if performance['completion_rate'] < 50:
        warnings.append("Low task completion rate - requires immediate attention")
        recommendations.append("Set daily task completion goals")
        recommendations.append("Break large tasks into smaller milestones")
    elif performance['completion_rate'] < 75:
        recommendations.append("Improve task completion rate for better performance")
    else:
        insights.append(f"Excellent completion rate: {performance['completion_rate']}%")
    
    # تحليل التسليم في الوقت
    if performance['on_time_rate'] < 70:
        warnings.append(f"Late delivery rate: {100 - performance['on_time_rate']}%")
        recommendations.append("Use calendar reminders for deadlines")
        recommendations.append("Start tasks earlier to avoid last-minute rush")
    else:
        insights.append(f"Great punctuality: {performance['on_time_rate']}% on-time delivery")
    
    # تحليل الجودة
    if performance['quality_score'] < 50:
        warnings.append("Low quality documentation")
        recommendations.append("Always attach deliverables to completed tasks")
        recommendations.append("Document your work process for better tracking")
    
    # تحليل حمل العمل
    pending = tasks_summary.get('pending', 0)
    if pending >= 5:
        warnings.append(f"Heavy workload: {pending} pending tasks")
        recommendations.append("Prioritize tasks by deadline and importance")
        recommendations.append("Consider delegating some tasks if possible")
    
    # توصيات حسب التصنيف
    if score >= 90:
        insights.append("Outstanding performance! Ready for leadership roles")
        recommendations.append("Consider mentoring junior team members")
        recommendations.append("Eligible for performance bonus and promotion")
    elif score >= 75:
        insights.append("Strong performer with growth potential")
        recommendations.append("Take on more challenging projects")
    elif score >= 60:
        insights.append("Average performance with room for improvement")
        recommendations.append("Schedule regular check-ins with manager")
    else:
        insights.append("Performance needs significant improvement")
        recommendations.append("Create a structured improvement plan")
        recommendations.append("Request additional training or support")
    
    return {
        'recommendations': recommendations,
        'warnings': warnings,
        'insights': insights
    }

# ==========================================
# API Endpoints
# ==========================================

@app.route('/api/ai/health', methods=['GET'])
def health_check():
    """فحص حالة الخدمة"""
    return jsonify({
        'status': 'healthy',
        'service': 'TaskGenius AI Service',
        'version': '2.0',
        'timestamp': datetime.now().isoformat()
    })

@app.route('/api/ai/employee-analysis/<email>', methods=['GET'])
def employee_analysis(email):
    """تحليل أداء موظف شامل"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب بيانات الموظف
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        employee = cursor.fetchone()
        
        if not employee:
            return jsonify({'error': 'Employee not found'}), 404
        
        # جلب المهام
        cursor.execute("SELECT * FROM tasks WHERE assigned_to = %s", (email,))
        tasks = cursor.fetchall()
        
        # حساب الأداء
        performance = calculate_performance_score(tasks)
        rating = get_performance_rating(performance['overall_score'])
        
        # إحصائيات المهام
        completed_tasks = [t for t in tasks if t['status'] == 'completed']
        pending_tasks = [t for t in tasks if t['status'] == 'pending']
        
        tasks_summary = {
            'total': len(tasks),
            'completed': len(completed_tasks),
            'pending': len(pending_tasks),
            'completion_percentage': round((len(completed_tasks) / len(tasks)) * 100, 1) if tasks else 0
        }
        
        # توليد التوصيات
        ai_analysis = generate_ai_recommendations(performance, tasks_summary)
        
        # حساب المكافأة
        base_salary = float(employee['salary'])
        max_bonus = base_salary * 0.20
        final_bonus = max_bonus * (performance['overall_score'] / 100)
        
        result = {
            'employee': {
                'id': employee['id'],
                'name': employee['name'],
                'email': employee['email'],
                'role': employee['role'],
                'joined': employee['created_at'].isoformat() if employee['created_at'] else None
            },
            'performance': {
                'score': performance['overall_score'],
                'completion_rate': performance['completion_rate'],
                'on_time_rate': performance['on_time_rate'],
                'quality_score': performance['quality_score'],
                'difficulty_score': performance['difficulty_score'],
                'rating': rating['rating'],
                'emoji': rating['emoji'],
                'color': rating['color']
            },
            'tasks': tasks_summary,
            'salary': {
                'base': base_salary,
                'max_bonus': round(max_bonus, 2),
                'earned_bonus': round(final_bonus, 2),
                'total': round(base_salary + final_bonus, 2)
            },
            'ai_analysis': ai_analysis,
            'generated_at': datetime.now().isoformat()
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/ai/team-analytics', methods=['GET'])
def team_analytics():
    """تحليلات الفريق الشاملة"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب جميع الموظفين (غير المدراء)
        cursor.execute("SELECT * FROM users WHERE role != 'Manager'")
        employees = cursor.fetchall()
        
        # جلب جميع المهام
        cursor.execute("SELECT * FROM tasks")
        all_tasks = cursor.fetchall()
        
        # تحليل كل موظف
        employee_analytics = []
        total_performance = 0
        
        for emp in employees:
            emp_tasks = [t for t in all_tasks if t['assigned_to'] == emp['email']]
            performance = calculate_performance_score(emp_tasks)
            rating = get_performance_rating(performance['overall_score'])
            
            base_salary = float(emp['salary'])
            bonus = base_salary * 0.20 * (performance['overall_score'] / 100)
            
            employee_analytics.append({
                'name': emp['name'],
                'email': emp['email'],
                'role': emp['role'],
                'performance_score': performance['overall_score'],
                'rating': rating['rating'],
                'emoji': rating['emoji'],
                'tasks_total': len(emp_tasks),
                'tasks_completed': len([t for t in emp_tasks if t['status'] == 'completed']),
                'base_salary': base_salary,
                'bonus': round(bonus, 2),
                'total_salary': round(base_salary + bonus, 2)
            })
            
            total_performance += performance['overall_score']
        
        # ترتيب حسب الأداء
        employee_analytics.sort(key=lambda x: x['performance_score'], reverse=True)
        
        # إحصائيات عامة
        completed_tasks = len([t for t in all_tasks if t['status'] == 'completed'])
        pending_tasks = len([t for t in all_tasks if t['status'] == 'pending'])
        
        # توزيع المهام حسب التصنيف
        tasks_by_role = {}
        for task in all_tasks:
            role = task.get('task_role', 'Other')
            tasks_by_role[role] = tasks_by_role.get(role, 0) + 1
        
        # توزيع الأولويات
        priority_distribution = {'high': 0, 'medium': 0, 'low': 0}
        for task in all_tasks:
            priority = task.get('priority', 'medium')
            priority_distribution[priority] = priority_distribution.get(priority, 0) + 1
        
        # المتميزون ومن يحتاج تحسين
        top_performers = [e for e in employee_analytics if e['performance_score'] >= 80]
        needs_attention = [e for e in employee_analytics if e['performance_score'] < 60]
        
        # حساب إجمالي الرواتب
        total_base = sum(e['base_salary'] for e in employee_analytics)
        total_bonus = sum(e['bonus'] for e in employee_analytics)
        
        result = {
            'summary': {
                'total_employees': len(employees),
                'total_tasks': len(all_tasks),
                'completed_tasks': completed_tasks,
                'pending_tasks': pending_tasks,
                'completion_rate': round((completed_tasks / len(all_tasks)) * 100, 1) if all_tasks else 0,
                'average_performance': round(total_performance / len(employees), 1) if employees else 0
            },
            'financial': {
                'total_base_salaries': round(total_base, 2),
                'total_bonuses': round(total_bonus, 2),
                'total_payroll': round(total_base + total_bonus, 2)
            },
            'distributions': {
                'tasks_by_role': tasks_by_role,
                'tasks_by_priority': priority_distribution,
                'tasks_by_status': {
                    'completed': completed_tasks,
                    'pending': pending_tasks
                }
            },
            'employees': employee_analytics,
            'highlights': {
                'top_performers': top_performers[:3],
                'needs_attention': needs_attention
            },
            'generated_at': datetime.now().isoformat()
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/ai/predict-performance/<email>', methods=['GET'])
def predict_performance(email):
    """توقع أداء الموظف المستقبلي"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب بيانات الموظف
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        employee = cursor.fetchone()
        
        if not employee:
            return jsonify({'error': 'Employee not found'}), 404
        
        # جلب المهام
        cursor.execute("SELECT * FROM tasks WHERE assigned_to = %s ORDER BY created_at", (email,))
        tasks = cursor.fetchall()
        
        if len(tasks) < 2:
            return jsonify({
                'prediction': 'Insufficient data',
                'message': 'Need at least 2 tasks to predict performance trend',
                'current_score': 0
            })
        
        # حساب الأداء الحالي
        current_performance = calculate_performance_score(tasks)
        
        # تحليل الاتجاه (Trend Analysis)
        # قسم المهام إلى نصفين لحساب التحسن
        mid = len(tasks) // 2
        first_half = tasks[:mid]
        second_half = tasks[mid:]
        
        first_perf = calculate_performance_score(first_half)
        second_perf = calculate_performance_score(second_half)
        
        # حساب معدل التغيير
        performance_change = second_perf['overall_score'] - first_perf['overall_score']
        
        # التوقع للشهر القادم
        if performance_change > 5:
            trend = 'improving'
            predicted_score = min(100, current_performance['overall_score'] + (performance_change * 0.5))
            trend_message = "Performance is trending upward! Keep up the great work."
        elif performance_change < -5:
            trend = 'declining'
            predicted_score = max(0, current_performance['overall_score'] + (performance_change * 0.5))
            trend_message = "Performance is trending downward. Consider reviewing work habits."
        else:
            trend = 'stable'
            predicted_score = current_performance['overall_score']
            trend_message = "Performance is stable. Look for opportunities to improve."
        
        # توصيات بناءً على التوقع
        recommendations = []
        if trend == 'improving':
            recommendations.append("Continue with current work habits")
            recommendations.append("Consider taking on leadership responsibilities")
        elif trend == 'declining':
            recommendations.append("Identify and address blockers")
            recommendations.append("Schedule a performance review meeting")
            recommendations.append("Focus on completing tasks before deadlines")
        else:
            recommendations.append("Set higher performance goals")
            recommendations.append("Take on more challenging tasks")
        
        result = {
            'employee': {
                'name': employee['name'],
                'email': employee['email']
            },
            'current': {
                'score': current_performance['overall_score'],
                'rating': get_performance_rating(current_performance['overall_score'])['rating']
            },
            'historical': {
                'first_period_score': first_perf['overall_score'],
                'second_period_score': second_perf['overall_score'],
                'change': round(performance_change, 1)
            },
            'prediction': {
                'trend': trend,
                'predicted_score': round(predicted_score, 1),
                'predicted_rating': get_performance_rating(predicted_score)['rating'],
                'confidence': 'medium' if len(tasks) >= 5 else 'low',
                'message': trend_message
            },
            'recommendations': recommendations,
            'generated_at': datetime.now().isoformat()
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/ai/smart-assign', methods=['POST'])
def smart_assign():
    """اقتراح أفضل موظف لمهمة جديدة"""
    data = request.json
    task_role = data.get('role')
    task_difficulty = data.get('difficulty', 'medium')
    task_priority = data.get('priority', 'medium')
    
    if not task_role:
        return jsonify({'error': 'Task role is required'}), 400
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب الموظفين من نفس التخصص
        cursor.execute("SELECT * FROM users WHERE role = %s", (task_role,))
        employees = cursor.fetchall()
        
        if not employees:
            return jsonify({
                'recommendation': None,
                'message': f'No employees found with role: {task_role}'
            })
        
        # تقييم كل موظف
        candidates = []
        
        for emp in employees:
            cursor.execute("SELECT * FROM tasks WHERE assigned_to = %s", (emp['email'],))
            tasks = cursor.fetchall()
            
            performance = calculate_performance_score(tasks)
            pending_count = len([t for t in tasks if t['status'] == 'pending'])
            
            # حساب نقاط التوفر (كلما قلت المهام المعلقة زادت النقاط)
            availability_score = max(0, 100 - (pending_count * 20))
            
            # النقاط الإجمالية للمرشح
            # الأداء (40%) + التوفر (40%) + الخبرة بالمهام الصعبة (20%)
            total_score = (
                performance['overall_score'] * 0.40 +
                availability_score * 0.40 +
                performance['difficulty_score'] * 0.20
            )
            
            # تحذير إذا كان محمل
            workload_warning = None
            if pending_count >= 5:
                workload_warning = {
                    'level': 'high',
                    'message': f'Heavy workload: {pending_count} pending tasks',
                    'icon': '🚨'
                }
            elif pending_count >= 3:
                workload_warning = {
                    'level': 'medium',
                    'message': f'Moderate workload: {pending_count} pending tasks',
                    'icon': '⚠️'
                }
            
            candidates.append({
                'id': emp['id'],
                'name': emp['name'],
                'email': emp['email'],
                'role': emp['role'],
                'performance_score': performance['overall_score'],
                'availability_score': availability_score,
                'pending_tasks': pending_count,
                'total_score': round(total_score, 1),
                'workload_warning': workload_warning
            })
        
        # ترتيب حسب النقاط
        candidates.sort(key=lambda x: x['total_score'], reverse=True)
        
        best_candidate = candidates[0]
        
        # توليد سبب التوصية
        reasons = []
        if best_candidate['performance_score'] >= 80:
            reasons.append(f"High performance score ({best_candidate['performance_score']}%)")
        if best_candidate['pending_tasks'] <= 2:
            reasons.append("Available capacity for new tasks")
        if best_candidate['availability_score'] >= 80:
            reasons.append("Excellent availability")
        
        result = {
            'recommendation': best_candidate,
            'reason': ' | '.join(reasons) if reasons else 'Best available candidate',
            'all_candidates': candidates,
            'task_info': {
                'role': task_role,
                'difficulty': task_difficulty,
                'priority': task_priority
            },
            'generated_at': datetime.now().isoformat()
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/ai/workload-analysis/<email>', methods=['GET'])
def workload_analysis(email):
    """تحليل حمل العمل للموظف"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب بيانات الموظف
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        employee = cursor.fetchone()
        
        if not employee:
            return jsonify({'error': 'Employee not found'}), 404
        
        # جلب المهام المعلقة
        cursor.execute("""
            SELECT * FROM tasks 
            WHERE assigned_to = %s AND status = 'pending'
            ORDER BY due_date ASC
        """, (email,))
        pending_tasks = cursor.fetchall()
        
        # تحليل المواعيد
        today = datetime.now().date()
        overdue = []
        due_today = []
        due_this_week = []
        due_later = []
        
        for task in pending_tasks:
            due_date = task['due_date']
            if isinstance(due_date, datetime):
                due_date = due_date.date()
            
            days_until = (due_date - today).days
            
            task_info = {
                'id': task['id'],
                'title': task['title'],
                'due_date': due_date.isoformat(),
                'priority': task['priority'],
                'difficulty': task['difficulty'],
                'days_until': days_until
            }
            
            if days_until < 0:
                overdue.append(task_info)
            elif days_until == 0:
                due_today.append(task_info)
            elif days_until <= 7:
                due_this_week.append(task_info)
            else:
                due_later.append(task_info)
        
        # تقييم حمل العمل
        total_pending = len(pending_tasks)
        
        if total_pending >= 7 or len(overdue) >= 2:
            workload_level = 'critical'
            workload_color = '#ef4444'
            workload_message = 'Critical workload! Immediate attention required.'
        elif total_pending >= 5 or len(overdue) >= 1:
            workload_level = 'high'
            workload_color = '#f97316'
            workload_message = 'Heavy workload. Consider prioritizing or reassigning tasks.'
        elif total_pending >= 3:
            workload_level = 'moderate'
            workload_color = '#eab308'
            workload_message = 'Moderate workload. Stay on track with deadlines.'
        else:
            workload_level = 'light'
            workload_color = '#22c55e'
            workload_message = 'Light workload. Capacity available for new tasks.'
        
        # توصيات
        recommendations = []
        if overdue:
            recommendations.append(f"Complete {len(overdue)} overdue task(s) immediately")
        if due_today:
            recommendations.append(f"Focus on {len(due_today)} task(s) due today")
        if workload_level in ['critical', 'high']:
            recommendations.append("Consider delegating some tasks")
            recommendations.append("Communicate with manager about workload")
        
        result = {
            'employee': {
                'name': employee['name'],
                'email': employee['email'],
                'role': employee['role']
            },
            'workload': {
                'level': workload_level,
                'color': workload_color,
                'message': workload_message,
                'total_pending': total_pending
            },
            'breakdown': {
                'overdue': {'count': len(overdue), 'tasks': overdue},
                'due_today': {'count': len(due_today), 'tasks': due_today},
                'due_this_week': {'count': len(due_this_week), 'tasks': due_this_week},
                'due_later': {'count': len(due_later), 'tasks': due_later}
            },
            'recommendations': recommendations,
            'generated_at': datetime.now().isoformat()
        }
        
        return jsonify(result)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

@app.route('/api/ai/monthly-report', methods=['GET'])
def monthly_report():
    """تقرير شهري شامل"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب جميع البيانات
        cursor.execute("SELECT * FROM users WHERE role != 'Manager'")
        employees = cursor.fetchall()
        
        cursor.execute("SELECT * FROM tasks")
        all_tasks = cursor.fetchall()
        
        # تحليل شامل
        report_data = {
            'report_title': 'Monthly Performance Report',
            'generated_at': datetime.now().isoformat(),
            'period': datetime.now().strftime('%B %Y'),
            'summary': {},
            'employees': [],
            'insights': [],
            'action_items': []
        }
        
        total_performance = 0
        total_salary = 0
        total_bonus = 0
        
        for emp in employees:
            emp_tasks = [t for t in all_tasks if t['assigned_to'] == emp['email']]
            performance = calculate_performance_score(emp_tasks)
            rating = get_performance_rating(performance['overall_score'])
            
            base = float(emp['salary'])
            bonus = base * 0.20 * (performance['overall_score'] / 100)
            
            report_data['employees'].append({
                'name': emp['name'],
                'role': emp['role'],
                'performance': performance['overall_score'],
                'rating': rating['rating'],
                'tasks_completed': len([t for t in emp_tasks if t['status'] == 'completed']),
                'tasks_total': len(emp_tasks),
                'salary': {
                    'base': base,
                    'bonus': round(bonus, 2),
                    'total': round(base + bonus, 2)
                }
            })
            
            total_performance += performance['overall_score']
            total_salary += base
            total_bonus += bonus
        
        # الملخص
        completed = len([t for t in all_tasks if t['status'] == 'completed'])
        report_data['summary'] = {
            'total_employees': len(employees),
            'total_tasks': len(all_tasks),
            'completed_tasks': completed,
            'completion_rate': round((completed / len(all_tasks)) * 100, 1) if all_tasks else 0,
            'average_performance': round(total_performance / len(employees), 1) if employees else 0,
            'total_payroll': round(total_salary + total_bonus, 2)
        }
        
        # رؤى تحليلية
        avg_perf = report_data['summary']['average_performance']
        if avg_perf >= 80:
            report_data['insights'].append("Team performance is excellent! Consider team rewards.")
        elif avg_perf >= 60:
            report_data['insights'].append("Team performance is satisfactory with room for improvement.")
        else:
            report_data['insights'].append("Team performance needs attention. Review processes and support.")
        
        # ترتيب الموظفين
        report_data['employees'].sort(key=lambda x: x['performance'], reverse=True)
        
        # عناصر العمل
        low_performers = [e for e in report_data['employees'] if e['performance'] < 60]
        if low_performers:
            report_data['action_items'].append({
                'priority': 'high',
                'action': f"Schedule performance reviews for {len(low_performers)} employee(s)"
            })
        
        return jsonify(report_data)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()

# ==========================================
# تشغيل الخدمة
# ==========================================

@app.route('/api/ai/manager-monthly-report', methods=['GET'])
def manager_monthly_report():
    """تقرير شهري شامل للمدير"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب جميع الموظفين (غير المدراء)
        cursor.execute("SELECT * FROM users WHERE role != 'Manager'")
        employees = cursor.fetchall()
        
        # جلب جميع المهام
        cursor.execute("SELECT * FROM tasks")
        all_tasks = cursor.fetchall()
        
        # الشهر الحالي
        current_month = datetime.now().strftime('%B %Y')
        
        # ==========================================
        # تحليل الموظفين
        # ==========================================
        employees_data = []
        total_performance = 0
        total_base_salary = 0
        total_bonus = 0
        
        for emp in employees:
            emp_tasks = [t for t in all_tasks if t['assigned_to'] == emp['email']]
            performance = calculate_performance_score(emp_tasks)
            rating = get_performance_rating(performance['overall_score'])
            
            base = float(emp['salary'])
            bonus = base * 0.20 * (performance['overall_score'] / 100)
            
            # تحليل المهام
            completed = [t for t in emp_tasks if t['status'] == 'completed']
            pending = [t for t in emp_tasks if t['status'] == 'pending']
            
            # حساب المهام المتأخرة
            overdue = 0
            today = datetime.now().date()
            for task in pending:
                due_date = task['due_date']
                if isinstance(due_date, datetime):
                    due_date = due_date.date()
                if due_date < today:
                    overdue += 1
            
            employees_data.append({
                'id': emp['id'],
                'name': emp['name'],
                'email': emp['email'],
                'role': emp['role'],
                'performance': {
                    'score': performance['overall_score'],
                    'completion_rate': performance['completion_rate'],
                    'on_time_rate': performance['on_time_rate'],
                    'quality_score': performance['quality_score'],
                    'rating': rating['rating'],
                    'emoji': rating['emoji']
                },
                'tasks': {
                    'total': len(emp_tasks),
                    'completed': len(completed),
                    'pending': len(pending),
                    'overdue': overdue
                },
                'salary': {
                    'base': base,
                    'bonus': round(bonus, 2),
                    'total': round(base + bonus, 2)
                }
            })
            
            total_performance += performance['overall_score']
            total_base_salary += base
            total_bonus += bonus
        
        # ترتيب حسب الأداء
        employees_data.sort(key=lambda x: x['performance']['score'], reverse=True)
        
        # ==========================================
        # إحصائيات عامة
        # ==========================================
        completed_tasks = len([t for t in all_tasks if t['status'] == 'completed'])
        pending_tasks = len([t for t in all_tasks if t['status'] == 'pending'])
        
        # توزيع الأولويات
        priority_dist = {'high': 0, 'medium': 0, 'low': 0}
        for task in all_tasks:
            p = task.get('priority', 'medium')
            priority_dist[p] = priority_dist.get(p, 0) + 1
        
        # توزيع حسب التصنيف
        role_dist = {}
        for task in all_tasks:
            role = task.get('task_role', 'Other')
            role_dist[role] = role_dist.get(role, 0) + 1
        
        # ==========================================
        # تحليل AI
        # ==========================================
        avg_performance = total_performance / len(employees) if employees else 0
        
        # أفضل الموظفين
        top_performers = [e for e in employees_data if e['performance']['score'] >= 80][:3]
        
        # يحتاجون اهتمام
        needs_attention = [e for e in employees_data if e['performance']['score'] < 60]
        
        # موظفين محملين بالعمل
        overloaded = [e for e in employees_data if e['tasks']['pending'] >= 5]
        
        # توصيات AI
        ai_recommendations = []
        ai_warnings = []
        ai_insights = []
        
        # تحليل الأداء العام
        if avg_performance >= 80:
            ai_insights.append({
                'type': 'success',
                'icon': '🌟',
                'title': 'Excellent Team Performance',
                'message': f'Team average performance is {avg_performance:.1f}%. Consider team rewards and recognition.'
            })
        elif avg_performance >= 60:
            ai_insights.append({
                'type': 'info',
                'icon': '📊',
                'title': 'Good Team Performance',
                'message': f'Team average is {avg_performance:.1f}%. There is room for improvement.'
            })
        else:
            ai_warnings.append({
                'type': 'warning',
                'icon': '⚠️',
                'title': 'Low Team Performance',
                'message': f'Team average is only {avg_performance:.1f}%. Immediate action required.'
            })
        
        # تحذيرات
        if needs_attention:
            ai_warnings.append({
                'type': 'warning',
                'icon': '📉',
                'title': f'{len(needs_attention)} Employee(s) Need Attention',
                'message': f'Schedule performance reviews for: {", ".join([e["name"] for e in needs_attention])}'
            })
        
        if overloaded:
            ai_warnings.append({
                'type': 'alert',
                'icon': '🔥',
                'title': f'{len(overloaded)} Employee(s) Overloaded',
                'message': f'Consider redistributing tasks from: {", ".join([e["name"] for e in overloaded])}'
            })
        
        # توصيات
        if top_performers:
            ai_recommendations.append({
                'icon': '🏆',
                'title': 'Recognize Top Performers',
                'message': f'Consider bonuses or promotions for: {", ".join([e["name"] for e in top_performers])}'
            })
        
        completion_rate = (completed_tasks / len(all_tasks) * 100) if all_tasks else 0
        if completion_rate < 70:
            ai_recommendations.append({
                'icon': '📋',
                'title': 'Improve Task Completion',
                'message': f'Current completion rate is {completion_rate:.1f}%. Set daily/weekly targets.'
            })
        
        ai_recommendations.append({
            'icon': '📅',
            'title': 'Schedule Monthly Reviews',
            'message': 'Regular 1-on-1 meetings help improve performance and engagement.'
        })
        
        # ==========================================
        # بناء التقرير
        # ==========================================
        report = {
            'report_type': 'manager_monthly',
            'title': f'Monthly Team Report - {current_month}',
            'generated_at': datetime.now().isoformat(),
            'period': current_month,
            
            'summary': {
                'total_employees': len(employees),
                'total_tasks': len(all_tasks),
                'completed_tasks': completed_tasks,
                'pending_tasks': pending_tasks,
                'completion_rate': round(completion_rate, 1),
                'average_performance': round(avg_performance, 1)
            },
            
            'financial': {
                'total_base_salaries': round(total_base_salary, 2),
                'total_bonuses': round(total_bonus, 2),
                'total_payroll': round(total_base_salary + total_bonus, 2),
                'average_salary': round((total_base_salary + total_bonus) / len(employees), 2) if employees else 0
            },
            
            'distributions': {
                'by_priority': priority_dist,
                'by_role': role_dist
            },
            
            'employees': employees_data,
            
            'highlights': {
                'top_performers': top_performers,
                'needs_attention': needs_attention,
                'overloaded_employees': overloaded
            },
            
            'ai_analysis': {
                'insights': ai_insights,
                'warnings': ai_warnings,
                'recommendations': ai_recommendations
            }
        }
        
        return jsonify(report)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


@app.route('/api/ai/employee-monthly-report/<email>', methods=['GET'])
def employee_monthly_report(email):
    """تقرير شهري شخصي للموظف"""
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب بيانات الموظف
        cursor.execute("SELECT * FROM users WHERE email = %s", (email,))
        employee = cursor.fetchone()
        
        if not employee:
            return jsonify({'error': 'Employee not found'}), 404
        
        # جلب المهام
        cursor.execute("SELECT * FROM tasks WHERE assigned_to = %s ORDER BY created_at DESC", (email,))
        tasks = cursor.fetchall()
        
        current_month = datetime.now().strftime('%B %Y')
        today = datetime.now().date()
        
        # ==========================================
        # تحليل الأداء
        # ==========================================
        performance = calculate_performance_score(tasks)
        rating = get_performance_rating(performance['overall_score'])
        
        # ==========================================
        # تحليل المهام
        # ==========================================
        completed_tasks = [t for t in tasks if t['status'] == 'completed']
        pending_tasks = [t for t in tasks if t['status'] == 'pending']
        
        # المهام المتأخرة
        overdue_tasks = []
        upcoming_tasks = []
        
        for task in pending_tasks:
            due_date = task['due_date']
            if isinstance(due_date, datetime):
                due_date = due_date.date()
            
            days_until = (due_date - today).days
            
            task_info = {
                'id': task['id'],
                'title': task['title'],
                'priority': task['priority'],
                'difficulty': task['difficulty'],
                'due_date': due_date.isoformat(),
                'days_until': days_until
            }
            
            if days_until < 0:
                overdue_tasks.append(task_info)
            elif days_until <= 7:
                upcoming_tasks.append(task_info)
        
        # تحليل الأولويات
        priority_breakdown = {'high': 0, 'medium': 0, 'low': 0}
        for task in tasks:
            p = task.get('priority', 'medium')
            priority_breakdown[p] = priority_breakdown.get(p, 0) + 1
        
        # تحليل الصعوبة
        difficulty_breakdown = {'easy': 0, 'medium': 0, 'hard': 0}
        for task in tasks:
            d = task.get('difficulty', 'medium')
            difficulty_breakdown[d] = difficulty_breakdown.get(d, 0) + 1
        
        # ==========================================
        # حساب الراتب والمكافأة
        # ==========================================
        base_salary = float(employee['salary'])
        max_bonus = base_salary * 0.20
        earned_bonus = max_bonus * (performance['overall_score'] / 100)
        total_salary = base_salary + earned_bonus
        
        # ==========================================
        # نقاط القوة والضعف
        # ==========================================
        strengths = []
        weaknesses = []
        
        if performance['completion_rate'] >= 80:
            strengths.append({
                'icon': '✅',
                'title': 'High Completion Rate',
                'value': f"{performance['completion_rate']}%",
                'description': 'Excellent task completion ability'
            })
        elif performance['completion_rate'] < 60:
            weaknesses.append({
                'icon': '📋',
                'title': 'Low Completion Rate',
                'value': f"{performance['completion_rate']}%",
                'description': 'Need to focus on completing assigned tasks'
            })
        
        if performance['on_time_rate'] >= 80:
            strengths.append({
                'icon': '⏰',
                'title': 'Punctual Delivery',
                'value': f"{performance['on_time_rate']}%",
                'description': 'Consistently meets deadlines'
            })
        elif performance['on_time_rate'] < 60:
            weaknesses.append({
                'icon': '⏰',
                'title': 'Late Deliveries',
                'value': f"{performance['on_time_rate']}%",
                'description': 'Need to improve time management'
            })
        
        if performance['quality_score'] >= 70:
            strengths.append({
                'icon': '⭐',
                'title': 'Quality Work',
                'value': f"{performance['quality_score']}%",
                'description': 'Good documentation and deliverables'
            })
        elif performance['quality_score'] < 40:
            weaknesses.append({
                'icon': '📎',
                'title': 'Missing Attachments',
                'value': f"{performance['quality_score']}%",
                'description': 'Remember to attach work deliverables'
            })
        
        # ==========================================
        # توصيات AI الشخصية
        # ==========================================
        ai_tips = []
        goals = []
        
        # توصيات بناءً على الأداء
        if performance['overall_score'] >= 90:
            ai_tips.append({
                'icon': '🌟',
                'message': 'Outstanding performance! You are eligible for leadership opportunities.'
            })
            goals.append('Mentor a junior team member')
            goals.append('Take on a challenging project')
        elif performance['overall_score'] >= 75:
            ai_tips.append({
                'icon': '👍',
                'message': 'Great job! A little more effort can make you a top performer.'
            })
            goals.append(f'Increase completion rate to {min(100, performance["completion_rate"] + 10)}%')
            goals.append('Complete all tasks before deadlines')
        elif performance['overall_score'] >= 60:
            ai_tips.append({
                'icon': '📈',
                'message': 'Good progress! Focus on the areas that need improvement.'
            })
            if performance['completion_rate'] < 70:
                goals.append('Complete at least 80% of assigned tasks')
            if performance['on_time_rate'] < 70:
                goals.append('Deliver 90% of tasks on time')
        else:
            ai_tips.append({
                'icon': '💪',
                'message': 'Your performance needs improvement. Let\'s work on it together!'
            })
            goals.append('Schedule a meeting with your manager')
            goals.append('Create a daily task checklist')
            goals.append('Set reminders for deadlines')
        
        # نصائح إضافية
        if overdue_tasks:
            ai_tips.append({
                'icon': '🚨',
                'message': f'You have {len(overdue_tasks)} overdue task(s). Complete them immediately!'
            })
        
        if len(pending_tasks) >= 5:
            ai_tips.append({
                'icon': '📊',
                'message': 'Heavy workload detected. Prioritize tasks by deadline and importance.'
            })
        
        # ==========================================
        # مقارنة مع الشهر السابق (محاكاة)
        # ==========================================
        # في التطبيق الحقيقي، يمكن حفظ البيانات التاريخية ومقارنتها
        comparison = {
            'performance_change': '+5%',  # محاكاة
            'tasks_change': '+2',
            'trend': 'improving'
        }
        
        # ==========================================
        # بناء التقرير
        # ==========================================
        report = {
            'report_type': 'employee_monthly',
            'title': f'Personal Monthly Report - {current_month}',
            'generated_at': datetime.now().isoformat(),
            'period': current_month,
            
            'employee': {
                'id': employee['id'],
                'name': employee['name'],
                'email': employee['email'],
                'role': employee['role'],
                'joined': employee['created_at'].isoformat() if employee['created_at'] else None
            },
            
            'performance': {
                'overall_score': performance['overall_score'],
                'completion_rate': performance['completion_rate'],
                'on_time_rate': performance['on_time_rate'],
                'quality_score': performance['quality_score'],
                'difficulty_score': performance['difficulty_score'],
                'rating': rating['rating'],
                'emoji': rating['emoji'],
                'color': rating['color']
            },
            
            'tasks_summary': {
                'total': len(tasks),
                'completed': len(completed_tasks),
                'pending': len(pending_tasks),
                'overdue': len(overdue_tasks),
                'completion_percentage': round((len(completed_tasks) / len(tasks) * 100), 1) if tasks else 0
            },
            
            'task_details': {
                'overdue': overdue_tasks,
                'upcoming': upcoming_tasks[:5],
                'by_priority': priority_breakdown,
                'by_difficulty': difficulty_breakdown
            },
            
            'salary': {
                'base': base_salary,
                'max_bonus': round(max_bonus, 2),
                'earned_bonus': round(earned_bonus, 2),
                'total': round(total_salary, 2),
                'bonus_percentage': round((earned_bonus / max_bonus * 100), 1) if max_bonus > 0 else 0
            },
            
            'analysis': {
                'strengths': strengths,
                'weaknesses': weaknesses,
                'tips': ai_tips,
                'goals': goals
            },
            
            'comparison': comparison
        }
        
        return jsonify(report)
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


# ==========================================
# مقارنة الموظفين للمهمة الجديدة
# ==========================================

@app.route('/api/ai/compare-employees/<role>', methods=['GET'])
def compare_employees_for_task(role):
    """مقارنة الموظفين حسب الدور واقتراح الأفضل"""
    
    conn = get_db_connection()
    if not conn:
        return jsonify({'error': 'Database connection failed'}), 500
    
    try:
        cursor = conn.cursor(dictionary=True)
        
        # جلب الموظفين بهذا الدور
        cursor.execute('''
            SELECT * FROM users 
            WHERE role = %s AND role != 'Manager'
        ''', (role,))
        employees = cursor.fetchall()
        
        if not employees:
            return jsonify({
                'error': f'No employees found with role: {role}',
                'employees': [],
                'recommendation': None
            })
        
        # جلب جميع المهام
        cursor.execute('SELECT * FROM tasks')
        all_tasks = cursor.fetchall()
        
        employees_comparison = []
        
        for emp in employees:
            # مهام هذا الموظف
            emp_tasks = [t for t in all_tasks if t['assigned_to'] == emp['email']]
            completed_tasks = [t for t in emp_tasks if t['status'] == 'completed']
            pending_tasks = [t for t in emp_tasks if t['status'] == 'pending']
            
            # حساب الأداء
            performance = calculate_performance_score(emp_tasks)
            
            # حساب عبء العمل الحالي
            workload = len(pending_tasks)
            
            # حساب معدل إنجاز المهام بهذا الدور
            role_tasks = [t for t in emp_tasks if t.get('task_role') == role]
            role_completed = [t for t in role_tasks if t['status'] == 'completed']
            role_success_rate = (len(role_completed) / len(role_tasks) * 100) if role_tasks else 0
            
            # حساب متوسط وقت الإنجاز
            avg_completion_days = 0
            if completed_tasks:
                total_days = 0
                count = 0
                for task in completed_tasks:
                    if task['created_at'] and task['completed_at']:
                        created = task['created_at']
                        completed = task['completed_at']
                        if hasattr(created, 'date'):
                            created = created.date()
                        if hasattr(completed, 'date'):
                            completed = completed.date()
                        days = (completed - created).days if hasattr(completed - created, 'days') else 0
                        total_days += max(0, days)
                        count += 1
                avg_completion_days = total_days / count if count > 0 else 0
            
            # نقاط التوصية (أعلى = أفضل)
            # الأداء (40%) + قلة عبء العمل (30%) + نجاح بنفس الدور (20%) + سرعة الإنجاز (10%)
            workload_score = max(0, 100 - (workload * 20))  # كل مهمة معلقة تخصم 20 نقطة
            speed_score = max(0, 100 - (avg_completion_days * 10))  # كل يوم يخصم 10 نقاط
            
            recommendation_score = (
                performance['overall_score'] * 0.40 +
                workload_score * 0.30 +
                role_success_rate * 0.20 +
                speed_score * 0.10
            )
            
            # تحديد الحالة
            if workload >= 5:
                availability = 'Overloaded 🔴'
                availability_color = '#ef4444'
            elif workload >= 3:
                availability = 'Busy 🟡'
                availability_color = '#eab308'
            else:
                availability = 'Available 🟢'
                availability_color = '#22c55e'
            
            employees_comparison.append({
                'id': emp['id'],
                'name': emp['name'],
                'email': emp['email'],
                'role': emp['role'],
                'performance': {
                    'overall_score': performance['overall_score'],
                    'completion_rate': performance['completion_rate'],
                    'on_time_rate': performance['on_time_rate'],
                    'quality_score': performance['quality_score']
                },
                'tasks': {
                    'total': len(emp_tasks),
                    'completed': len(completed_tasks),
                    'pending': workload,
                    'role_tasks': len(role_tasks),
                    'role_success_rate': round(role_success_rate, 1)
                },
                'workload': {
                    'current': workload,
                    'status': availability,
                    'color': availability_color,
                    'score': workload_score
                },
                'speed': {
                    'avg_days': round(avg_completion_days, 1),
                    'score': round(speed_score, 1)
                },
                'recommendation_score': round(recommendation_score, 1)
            })
        
        # ترتيب حسب نقاط التوصية
        employees_comparison.sort(key=lambda x: x['recommendation_score'], reverse=True)
        
        # أفضل موظف
        best = employees_comparison[0] if employees_comparison else None
        
        # بناء التوصية
        recommendation = None
        if best:
            reasons = []
            if best['performance']['overall_score'] >= 70:
                reasons.append(f"High performance ({best['performance']['overall_score']}%)")
            if best['workload']['current'] < 3:
                reasons.append(f"Low workload ({best['workload']['current']} pending tasks)")
            if best['tasks']['role_success_rate'] >= 80:
                reasons.append(f"Excellent {role} success rate ({best['tasks']['role_success_rate']}%)")
            if best['speed']['avg_days'] < 5:
                reasons.append(f"Fast completion ({best['speed']['avg_days']} days avg)")
            
            if not reasons:
                reasons.append("Best available option based on overall metrics")
            
            recommendation = {
                'employee': best,
                'reasons': reasons,
                'confidence': 'High' if best['recommendation_score'] >= 70 else 'Medium' if best['recommendation_score'] >= 50 else 'Low',
                'message': f"🎯 Recommended: {best['name']} ({best['email']}) with {best['recommendation_score']}% match score"
            }
        
        return jsonify({
            'role': role,
            'total_candidates': len(employees_comparison),
            'employees': employees_comparison,
            'recommendation': recommendation,
            'generated_at': datetime.now().isoformat()
        })
        
    except Exception as e:
        return jsonify({'error': str(e)}), 500
    finally:
        cursor.close()
        conn.close()


if __name__ == '__main__':
    print("=" * 50)
    print("🤖 TaskGenius AI Service")
    print("=" * 50)
    print(f"🚀 Starting server on http://localhost:5000")
    print("📊 Available Endpoints:")
    print("   - GET  /api/ai/health")
    print("   - GET  /api/ai/employee-analysis/<email>")
    print("   - GET  /api/ai/team-analytics")
    print("   - GET  /api/ai/predict-performance/<email>")
    print("   - POST /api/ai/smart-assign")
    print("   - GET  /api/ai/workload-analysis/<email>")
    print("   - GET  /api/ai/monthly-report")
    print("   - GET  /api/ai/manager-monthly-report")
    print("   - GET  /api/ai/employee-monthly-report/<email>")
    print("   - GET  /api/ai/compare-employees/<role>  🆕")
    print("=" * 50)
    
    app.run(host='0.0.0.0', port=5000, debug=True)