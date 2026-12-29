import React, { useState, useEffect } from 'react';
import { Send, LogOut, CheckCircle2, X, Calendar } from 'lucide-react';
import { supabase } from './supabaseClient';
import LoginScreen from './components/LoginScreen';
import Snowman from './components/Snowman';

function getDateOffset(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().split('T')[0];
}

function isTomorrowText(lower) {
  return /tom+o?r+o?w+|tom+row|tmrw/.test(lower);
}

function parseInputLocally(text, existingTasks) {
  const lower = text.toLowerCase().trim();

  // 1. CHECK IF USER IS ASKING FOR SCHEDULE
  const isQuery =
    /^(tell|show|what|list|my|check|give)/.test(lower) ||
    lower.includes('schedule') ||
    lower.includes('secdul') ||
    lower.includes('plan');

  if (isQuery) {
    if (isTomorrowText(lower)) {
      const targetDate = getDateOffset(1);
      const found = existingTasks.filter((t) => t.date === targetDate);
      return {
        action: 'QUERY',
        title: `Tomorrow (${targetDate})`,
        items: found,
        toast: found.length ? `${found.length} task(s) tomorrow` : 'No tasks tomorrow',
      };
    }

    if (lower.includes('today')) {
      const targetDate = getDateOffset(0);
      const found = existingTasks.filter((t) => t.date === targetDate);
      return {
        action: 'QUERY',
        title: `Today (${targetDate})`,
        items: found,
        toast: found.length ? `${found.length} task(s) today` : 'No tasks today',
      };
    }

    return {
      action: 'QUERY',
      title: 'Your Upcoming Schedule',
      items: existingTasks,
      toast: existingTasks.length ? `${existingTasks.length} saved task(s)` : 'No tasks yet',
    };
  }

  // 2. CANCEL / DELETE / REMOVE
  if (lower.includes('cancel') || lower.includes('delete') || lower.includes('remove')) {
    const match = existingTasks.find((t) =>
      lower.includes(t.title.toLowerCase().split(' ')[0])
    );
    if (match) {
      return { action: 'CANCEL', task: match, toast: 'Task removed' };
    }
    if (existingTasks.length > 0) {
      return {
        action: 'CANCEL',
        task: existingTasks[existingTasks.length - 1],
        toast: 'Task removed',
      };
    }
    return { action: 'NONE', toast: 'No matching task found' };
  }

  // 3. EXTRACT TIME
  let time = '17:00';
  const timeMatch = lower.match(/(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/);
  if (timeMatch) {
    let hour = parseInt(timeMatch[1], 10);
    const min = timeMatch[2] || '00';
    const period = timeMatch[3];
    if (period === 'pm' && hour < 12) hour += 12;
    if (period === 'am' && hour === 12) hour = 0;
    time = `${String(hour).padStart(2, '0')}:${min}`;
  }

  // 4. EXTRACT DATE
  const date = isTomorrowText(lower) ? getDateOffset(1) : getDateOffset(0);

  // 5. CLEAN TITLE
  const title =
    text
      .replace(/tom+o?r+o?w+|tom+row|tmrw|today|please|set|alert|add|task|on|at|is|my|for/gi, '')
      .replace(/\d{1,2}(:\d{2})?\s*(am|pm)?/gi, '')
      .replace(/\s+/g, ' ')
      .trim() || 'New Task';

  // 6. RESCHEDULE / UPDATE
  if (lower.includes('reschedule') || lower.includes('update') || lower.includes('move')) {
    const target = existingTasks[existingTasks.length - 1];
    if (target) {
      return {
        action: 'RESCHEDULE',
        task: { ...target, date, time },
        toast: 'Task updated',
      };
    }
  }

  // 7. CREATE NEW TASK
  return {
    action: 'CREATE',
    task: { title, date, time, reminder_minutes_before: 15 },
    toast: 'Task added',
  };
}

export default function App() {
  const [user, setUser] = useState(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [toast, setToast] = useState(null);
  const [schedulePopup, setSchedulePopup] = useState(null);
  const [tasks, setTasks] = useState([]);

  const showToast = (message) => {
    setToast(message);
    setTimeout(() => setToast(null), 3000);
  };

  // Listen to Supabase Auth session
  useEffect(() => {
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      setAuthLoading(false);
    });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setUser(session?.user ?? null);
    });

    return () => subscription.unsubscribe();
  }, []);

  // Load user's tasks from Supabase
  useEffect(() => {
    if (!user) {
      setTasks([]);
      return;
    }

    if ('Notification' in window && Notification.permission === 'default') {
      Notification.requestPermission();
    }

    const fetchTasks = async () => {
      const { data, error } = await supabase
        .from('tasks')
        .select('*')
        .eq('user_id', user.id)
        .order('date', { ascending: true });

      if (!error && data) {
        setTasks(data);
      }
    };

    fetchTasks();
  }, [user]);

  // Check every 30s for tasks that are 15 minutes away
  useEffect(() => {
    const firedIds = new Set();

    const timer = setInterval(() => {
      if (!('Notification' in window) || Notification.permission !== 'granted') return;

      const now = Date.now();
      tasks.forEach((task) => {
        const taskTime = new Date(`${task.date}T${task.time}:00`).getTime();
        const minsBefore = task.reminder_minutes_before ?? 15;
        const alertTime = taskTime - minsBefore * 60 * 1000;

        if (now >= alertTime && now < taskTime && !firedIds.has(task.id)) {
          firedIds.add(task.id);
          new Notification(`❄️ SnowPlan Reminder: ${task.title}`, {
            body: `Starts at ${task.time} (in ${minsBefore} mins)`,
          });
        }
      });
    }, 30000);

    return () => clearInterval(timer);
  }, [tasks]);

  if (authLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center text-gray-600 text-sm">
        Loading SnowPlan AI...
      </div>
    );
  }

  if (!user) {
    return <LoginScreen />;
  }

  const displayName =
    user.user_metadata?.full_name || user.email?.split('@')[0] || 'there';

  const sendMessage = async (e) => {
    e.preventDefault();
    if (!input.trim() || loading) return;

    const userMsg = input.trim();
    setInput('');
    setLoading(true);
    setSchedulePopup(null);

    try {
      const local = parseInputLocally(userMsg, tasks);

      if (local.action === 'CREATE') {
        const { data, error } = await supabase
          .from('tasks')
          .insert([{ ...local.task, user_id: user.id }])
          .select()
          .single();

        if (error) throw error;
        setTasks((prev) => [...prev, data]);
        showToast('Task added');
      } else if (local.action === 'CANCEL' && local.task?.id) {
        const { error } = await supabase
          .from('tasks')
          .delete()
          .eq('id', local.task.id);

        if (error) throw error;
        setTasks((prev) => prev.filter((t) => t.id !== local.task.id));
        showToast('Task removed');
      } else if (local.action === 'RESCHEDULE' && local.task?.id) {
        const { data, error } = await supabase
          .from('tasks')
          .update({ date: local.task.date, time: local.task.time })
          .eq('id', local.task.id)
          .select()
          .single();

        if (error) throw error;
        setTasks((prev) =>
          prev.map((t) => (t.id === local.task.id ? data : t))
        );
        showToast('Task updated');
      } else if (local.action === 'QUERY') {
        setSchedulePopup({
          title: local.title,
          items: local.items,
        });
        showToast(local.toast);
      } else {
        showToast(local.toast);
      }
    } catch (err) {
      showToast(err.message || 'Could not save task');
    } finally {
      setLoading(false);
    }
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
  };

  return (
    <div className="min-h-screen flex flex-col relative">
      {/* Corner Toast Popup */}
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 flex items-center gap-2 bg-gray-900 text-yellow-300 px-4 py-3 rounded-xl shadow-lg text-sm font-medium">
          <CheckCircle2 size={16} className="text-yellow-400" />
          <span>{toast}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="ml-2 text-gray-400 hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Snowflakes */}
      {[...Array(14)].map((_, i) => (
        <span
          key={i}
          className="snowflake"
          style={{
            left: `${(i * 7.5) % 100}%`,
            fontSize: `${12 + (i % 3) * 6}px`,
            animationDuration: `${8 + (i % 5) * 3}s`,
            animationDelay: `${i * 0.7}s`,
          }}
        >
          ❄
        </span>
      ))}

      {/* Top Bar */}
      <header className="relative z-10 flex items-center justify-between px-6 py-4">
        <div className="flex items-center gap-2 font-bold text-gray-900">
          <Snowman size={30} />
          <span>SnowPlan AI</span>
        </div>
        <button
          type="button"
          onClick={handleSignOut}
          className="flex items-center gap-1.5 text-xs font-medium text-gray-600 hover:text-gray-900 bg-white/70 px-3 py-1.5 rounded-full border border-yellow-200"
        >
          <LogOut size={14} />
          <span>Sign out</span>
        </button>
      </header>

      {/* Main Centered Area */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-4 pb-10">
        <div className="text-center mb-6 max-w-xl">
          <div className="flex justify-center mb-2">
            <Snowman size={74} />
          </div>
          <h1 className="text-3xl font-bold text-gray-900">
            Hi {displayName}, what&apos;s your plan?
          </h1>
          <p className="text-gray-600 mt-2 text-sm">
            Tasks save quietly to Supabase. Ask anytime to see today&apos;s or tomorrow&apos;s schedule.
          </p>
        </div>

        <form
          onSubmit={sendMessage}
          className="frost-card w-full max-w-2xl rounded-2xl p-2 flex items-center gap-2"
        >
          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder='Try: "tomorrow gym at 6 pm" or "tell tomorrow schedule"'
            className="flex-1 bg-transparent px-4 py-3 text-gray-900 placeholder-gray-400 focus:outline-none text-sm"
          />
          <button
            type="submit"
            disabled={loading}
            className="p-3 rounded-xl bg-yellow-400 hover:bg-yellow-500 text-gray-900 transition disabled:opacity-50"
          >
            <Send size={18} />
          </button>
        </form>

        {schedulePopup && (
          <div className="frost-card w-full max-w-2xl mt-5 rounded-2xl p-4 text-sm">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2 font-bold text-gray-900">
                <Calendar size={16} className="text-yellow-600" />
                <span>{schedulePopup.title}</span>
              </div>
              <button
                type="button"
                onClick={() => setSchedulePopup(null)}
                className="text-gray-400 hover:text-gray-700"
              >
                <X size={16} />
              </button>
            </div>

            {schedulePopup.items.length === 0 ? (
              <p className="text-gray-500 text-xs">No tasks scheduled for this time.</p>
            ) : (
              <div className="space-y-2">
                {schedulePopup.items.map((t) => (
                  <div
                    key={t.id}
                    className="flex items-center justify-between bg-white/70 px-3 py-2 rounded-xl border border-yellow-100"
                  >
                    <span className="font-medium text-gray-900">{t.title}</span>
                    <span className="text-xs text-gray-600">
                      {t.date} at {t.time}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>
    </div>
  );
}
