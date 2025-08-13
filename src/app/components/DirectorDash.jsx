"use client";
import React, { useEffect, useMemo, useState } from "react";

// DirectorDash — ultra-lean MVP
// Constraints: single-file React component, <600 LOC, no backend.
// Storage: localStorage. Scope: one company, N directors. Daily target per director.
// Core loop: Add tasks -> complete tasks -> shared bar 0→10 (step = 10/N). Daily achievement when all at target.
// Notes: Minimal recurrence (quick presets) stored as text; no RRULE engine in MVP.

const QUOTES = [
  "Small steps every day lead to big results.",
  "Done beats perfect.",
  "Discipline is destiny.",
  "Your future is built today.",
  "One more task. One more win.",
  "Consistency compounds.",
  "Action cures doubt.",
  "You’ve got this.",
  "Finish strong.",
  "Little by little becomes a lot.",
];

const todayKey = () => new Date().toISOString().slice(0, 10);

const seed = {
  company: { id: "c1", name: "Slidelya", isPublic: true },
  directors: [
    { id: "u1", name: "Umer", dailyTarget: 3, streak: 0, lastWin: null },
    { id: "u2", name: "Usman", dailyTarget: 3, streak: 0, lastWin: null },
    { id: "u3", name: "Ali", dailyTarget: 3, streak: 0, lastWin: null },
  ],
  tasks: [], // {id, ownerId, title, due(YYYY-MM-DD), status:'open'|'done', recurrence:'none'|'daily'|'weekdays'|'weekly'}
  nudges: [], // {to, from, date}
  wins: {},  // { 'YYYY-MM-DD': true }
};

function useLocalState(key, initial) {
  const [val, setVal] = useState(() => {
    try {
      const raw = typeof window !== "undefined" ? localStorage.getItem(key) : null;
      return raw ? JSON.parse(raw) : initial;
    } catch {
      return initial;
    }
  });
  useEffect(() => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  }, [key, val]);
  return [val, setVal];
}

function ProgressBar({ value /* expects bar in 0..10 */ }) {
  const pct = Math.min(100, Math.max(0, value * 10));
  return (
    <div className="w-full bg-gray-200 rounded-2xl h-6 overflow-hidden">
      <div className="h-6 bg-blue-600 transition-all" style={{ width: pct + "%" }} />
    </div>
  );
}

function Card({ title, children, right }) {
  return (
    <div className="bg-white rounded-2xl shadow p-4 border border-gray-100">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
        {right}
      </div>
      {children}
    </div>
  );
}

function tinyId() { return Math.random().toString(36).slice(2, 9); }

function nextWeekday(dateStr) {
  const d = new Date(dateStr);
  const day = d.getDay();
  const add = day === 5 ? 3 : day === 6 ? 2 : 1; // Fri->Mon, Sat->Mon, else +1
  d.setDate(d.getDate() + add);
  return d.toISOString().slice(0, 10);
}

function nextWeekly(dateStr) { const d = new Date(dateStr); d.setDate(d.getDate() + 7); return d.toISOString().slice(0, 10); }

function recurrenceNext(recurrence, dateStr) {
  if (recurrence === "daily") { const d = new Date(dateStr); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); }
  if (recurrence === "weekdays") return nextWeekday(dateStr);
  if (recurrence === "weekly") return nextWeekly(dateStr);
  return null;
}

// --- Pure helper for tests & logic ---
function computeLagging(directors, tasks, date) {
  return directors
    .filter((d) => tasks.filter((t) => t.ownerId === d.id && t.due === date && t.status === "done").length < (d.dailyTarget || 3))
    .map((d) => d.id);
}

export default function DirectorDash() {
  const [state, setState] = useLocalState("directordash_mvp", seed);
  const [me, setMe] = useLocalState("directordash_me", state.directors[0].id);
  const [title, setTitle] = useState("");
  const [recurrence, setRecurrence] = useState("none");
  const [due, setDue] = useState(todayKey());
  const [quote, setQuote] = useState(null);
  const today = todayKey();

  function tasksFor(uid, date) { return state.tasks.filter((t) => t.ownerId === uid && t.due === date); }
  function doneCount(uid, date) { return tasksFor(uid, date).filter((t) => t.status === "done").length; }
  function randomQuote() { return QUOTES[Math.floor(Math.random() * QUOTES.length)]; }
  function laggingDirectors(date = today) { return computeLagging(state.directors, state.tasks, date); }

  // Persist schema evolution when seed changes + show a quote if I'm lagging
  useEffect(() => {
    if (!state.directors.find((d) => d.id === me)) setMe(state.directors[0]?.id || "");
    const laggers = laggingDirectors();
    if (laggers.includes(me)) setQuote(randomQuote());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const N = state.directors.length || 1;
  const step = 10 / N;

  const completedDirectors = useMemo(() =>
    state.directors.filter((d) => doneCount(d.id, today) >= (d.dailyTarget || 3)),
  [state, today]);

  const bar = useMemo(() => completedDirectors.length * step, [completedDirectors.length, step]);

  useEffect(() => {
    // Award daily win once when bar hits 10 and not yet won today
    if (bar >= 10 && !state.wins[today]) {
      const updatedDirs = state.directors.map((d) => ({ ...d, streak: (d.lastWin === today ? d.streak : d.streak + 1), lastWin: today }));
      setState({ ...state, directors: updatedDirs, wins: { ...state.wins, [today]: true } });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bar, today]);

  function addTask() {
    if (!title.trim()) return;
    const t = { id: tinyId(), ownerId: me, title: title.trim(), due, status: "open", recurrence };
    setState({ ...state, tasks: [...state.tasks, t] });
    setTitle(""); setRecurrence("none"); setDue(today);
  }

  function toggleTask(id) {
    const tasks = state.tasks.map((t) => (t.id === id ? { ...t, status: t.status === "done" ? "open" : "done" } : t));
    setState({ ...state, tasks });
  }

  function nudge(to) {
    const today = todayKey();
    const exists = state.nudges.find((n) => n.to === to && n.from === me && n.date === today);
    if (exists) return alert("You already nudged today.");
    const nudges = [...state.nudges, { id: tinyId(), to, from: me, date: today, type: "peer" }];
    setState({ ...state, nudges });
    alert("Nudge sent ✨");
  }

  function quickSeed(day = today) {
    const tasks = [...state.tasks];
    state.directors.forEach((d) => { for (let i = 1; i <= 3; i++) tasks.push({ id: tinyId(), ownerId: d.id, title: `Task ${i} for ${d.name}`, due: day, status: "open", recurrence: "none" }); });
    setState({ ...state, tasks });
  }

  function clearToday() {
    const today = todayKey();
    const tasks = state.tasks.filter((t) => t.due !== today);
    const wins = { ...state.wins }; delete wins[today];
    setState({ ...state, tasks, wins });
  }

  function changeTarget(uid, delta) {
    setState({ ...state, directors: state.directors.map((d) => (d.id === uid ? { ...d, dailyTarget: Math.max(1, (d.dailyTarget || 3) + delta) } : d)) });
  }

  function rollRecurrence() {
    // When a task is completed and has recurrence, generate the next instance (simple cron)
    const tasks = state.tasks.slice();
    let changed = false;
    for (const t of state.tasks) {
      if (t.status === "done" && t.recurrence && t.recurrence !== "none") {
        const next = recurrenceNext(t.recurrence, t.due);
        if (next && !state.tasks.find((x) => x.ownerId === t.ownerId && x.title === t.title && x.due === next)) {
          tasks.push({ ...t, id: tinyId(), due: next, status: "open" });
          changed = true;
        }
      }
    }
    if (changed) setState({ ...state, tasks });
  }

  useEffect(() => { rollRecurrence(); }, [state.tasks]);

  const my = state.directors.find((d) => d.id === me) || state.directors[0];
  const myTasks = my ? tasksFor(my.id, today) : [];
  const myDone = my ? doneCount(my.id, today) : 0;

  // -------- Developer Tests (inline, non-blocking) --------
  function runTests() {
    const results = [];
    const push = (name, ok) => { results.push({ name, ok }); if (!ok) console.error("Test failed:", name); };

    // Test 1: step size math
    const step5 = 10 / 5; push("Step size with 5 directors is 2", Math.abs(step5 - 2) < 1e-9);

    // Test 2: bar math (3 of 5 directors complete => 6/10)
    const barVal = 3 * step5; push("Bar value 3/5 => 6", Math.abs(barVal - 6) < 1e-9);

    // Test 3: computeLagging
    const date = "2025-01-01";
    const dirs = [{ id: "a", dailyTarget: 2 }, { id: "b", dailyTarget: 1 }];
    const tasks = [
      { ownerId: "a", due: date, status: "done" },
      { ownerId: "b", due: date, status: "open" },
    ];
    const lag = computeLagging(dirs, tasks, date); push("Lagging directors [a,b]", lag.includes("a") && lag.includes("b") && lag.length === 2);

    // Test 4: recurrenceNext weekdays (Fri -> Mon)
    const fri = "2025-08-15"; // Friday
    const mon = recurrenceNext("weekdays", fri); push("Weekdays recurrence skips weekend", mon === "2025-08-18");

    // Test 5: recurrenceNext daily
    const d1 = recurrenceNext("daily", "2025-08-10"); push("Daily recurrence +1 day", d1 === "2025-08-11");

    return results;
  }
  const testResults = useMemo(runTests, []);
  const testsPassed = testResults.every((t) => t.ok);

  return (
    <div className="min-h-screen bg-white text-gray-900">
      <header className="max-w-4xl mx-auto px-4 py-5 flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">DirectorDash — MVP</h1>
          <p className="text-sm text-gray-600">Ultra-simple daily accountability for directors</p>
        </div>
        <div className="flex items-center gap-3">
          <select className="border rounded-xl px-3 py-2" value={me} onChange={(e) => setMe(e.target.value)}>
            {state.directors.map((d) => (<option key={d.id} value={d.id}>{d.name}</option>))}
          </select>
          <button className="px-3 py-2 rounded-xl bg-gray-100" onClick={() => quickSeed()}>Seed tasks</button>
          <button className="px-3 py-2 rounded-xl bg-gray-100" onClick={clearToday}>Clear today</button>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 pb-24 space-y-6">
        <Card title="Today’s Company Goal Bar" right={<span className="text-sm text-gray-600">Step {step.toFixed(2)} per director</span>}>
          <div className="space-y-3">
            <ProgressBar value={bar} />
            <div className="flex items-center justify-between text-sm">
              <span>{(bar).toFixed(1)} / 10</span>
              <span>{completedDirectors.length} / {N} directors at target</span>
            </div>
            {state.wins[today] && (
              <div className="mt-2 p-3 rounded-xl bg-green-50 text-green-800">🎉 All directors hit target! Daily Achievement Card unlocked.</div>
            )}
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card title="My Tasks (Today)">
            <div className="space-y-3">
              {myTasks.length === 0 && <div className="text-sm text-gray-600">No tasks yet. Add a few to reach your daily target.</div>}
              {myTasks.map((t) => (
                <label key={t.id} className="flex items-center gap-3 p-2 rounded-xl hover:bg-gray-50 cursor-pointer">
                  <input type="checkbox" className="w-5 h-5" checked={t.status === "done"} onChange={() => toggleTask(t.id)} />
                  <div className={"flex-1 " + (t.status === "done" ? "line-through text-gray-500" : "")}>{t.title}</div>
                  {t.recurrence !== "none" && <span className="text-xs px-2 py-1 rounded-full bg-gray-100">{t.recurrence}</span>}
                </label>
              ))}
            </div>
            <div className="mt-4 flex items-center justify-between text-sm">
              <div>Completed: <b>{myDone}</b> / Target: <b>{my?.dailyTarget || 3}</b></div>
              <div className="flex items-center gap-2">
                <button className="px-2 py-1 rounded-lg bg-gray-100" onClick={() => changeTarget(my.id, -1)}>-</button>
                <button className="px-2 py-1 rounded-lg bg-gray-100" onClick={() => changeTarget(my.id, +1)}>+</button>
              </div>
            </div>
            {quote && myDone < (my?.dailyTarget || 3) && (
              <div className="mt-3 p-3 rounded-xl bg-yellow-50 text-yellow-900">💡 {quote}</div>
            )}
          </Card>

          <Card title="Team Status">
            <ul className="divide-y">
              {state.directors.map((d) => {
                const dc = doneCount(d.id, today);
                const atTarget = dc >= (d.dailyTarget || 3);
                return (
                  <li key={d.id} className="py-3 flex items-center justify-between">
                    <div>
                      <div className="font-medium">{d.name}</div>
                      <div className="text-sm text-gray-600">Done {dc}/{d.dailyTarget || 3} · Streak {d.streak}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      {!atTarget && d.id !== me && (
                        <button className="px-3 py-1.5 rounded-xl bg-blue-50 text-blue-700" onClick={() => nudge(d.id)}>Nudge</button>
                      )}
                      {atTarget && <span className="px-3 py-1.5 rounded-xl bg-green-50 text-green-700">At target</span>}
                    </div>
                  </li>
                );
              })}
            </ul>
          </Card>
        </div>

        <Card title="Add Task" right={<span className="text-sm text-gray-600">Quick inputs</span>}>
          <div className="grid md:grid-cols-4 gap-3 items-end">
            <div className="md:col-span-2">
              <label className="text-sm text-gray-600">Title</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} className="w-full mt-1 border rounded-xl px-3 py-2" placeholder="e.g., Call stakeholder" />
            </div>
            <div>
              <label className="text-sm text-gray-600">Due</label>
              <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className="w-full mt-1 border rounded-xl px-3 py-2" />
            </div>
            <div>
              <label className="text-sm text-gray-600">Recurrence</label>
              <select value={recurrence} onChange={(e) => setRecurrence(e.target.value)} className="w-full mt-1 border rounded-xl px-3 py-2">
                <option value="none">None</option>
                <option value="daily">Daily</option>
                <option value="weekdays">Weekdays</option>
                <option value="weekly">Weekly</option>
              </select>
            </div>
            <div className="md:col-span-4 flex gap-3">
              <button onClick={addTask} className="px-4 py-2 rounded-xl bg-blue-600 text-white">Add</button>
              <button onClick={() => { setTitle(""); setRecurrence("none"); setDue(today); }} className="px-4 py-2 rounded-xl bg-gray-100">Reset</button>
            </div>
          </div>
        </Card>

        <div className="grid md:grid-cols-2 gap-6">
          <Card title="Achievements">
            {!state.wins[today] && <div className="text-sm text-gray-600">Win today by getting all directors to target.</div>}
            {state.wins[today] && (
              <div className="grid grid-cols-2 gap-3">
                {state.directors.map((d) => (
                  <div key={d.id} className="p-3 rounded-xl border bg-gradient-to-br from-green-50 to-green-100">
                    <div className="text-sm text-gray-700">{today}</div>
                    <div className="text-lg font-semibold">Daily Card</div>
                    <div className="text-sm">{d.name} · Streak {d.streak}</div>
                  </div>
                ))}
              </div>
            )}
          </Card>
          {/* <Card title="Nudges & Quotes">
            <div className="text-sm text-gray-600">Peer nudges sent today:</div>
            <ul className="mt-2 space-y-2">
              {state.nudges.filter((n) => n.date === today).map((n) => {
                const from = state.directors.find((d) => d.id === n.from)?.name || "?";
                const to = state.directors.find((d) => d.id === n.to)?.name || "?";
                return <li key={n.id} className="text-sm">👉 {from} nudged {to}</li>;
              })}
              {state.nudges.filter((n) => n.date === today).length === 0 && <li className="text-sm text-gray-600">No nudges yet.</li>}
            </ul>
            <div className="mt-3 p-3 rounded-xl bg-gray-50">
              <div className="text-sm text-gray-600">Random quote</div>
              <div className="font-medium">{QUOTES[Math.floor(Math.random() * QUOTES.length)]}</div>
            </div>
          </Card> */}
        </div>

        <Card title="Company & Privacy">
          <div className="flex items-center justify-between">
            <div>
              <div className="font-medium">{state.company.name}</div>
              <div className="text-sm text-gray-600">Directors: {N} · League: {state.company.isPublic ? "Opt-in" : "Private"}</div>
            </div>
            <button className="px-3 py-1.5 rounded-xl bg-gray-100" onClick={() => setState({ ...state, company: { ...state.company, isPublic: !state.company.isPublic } })}>
              Toggle League
            </button>
          </div>
        </Card>

        {/* <Card title={`Developer Tests — ${testsPassed ? "All passed" : "Some failed"}`} right={<span className={testsPassed ? "text-green-700" : "text-red-700"}>{testsPassed ? "✅" : "❌"}</span>}>
          <ul className="text-sm list-disc pl-5">
            {testResults.map((t) => (
              <li key={t.name} className={t.ok ? "text-green-700" : "text-red-700"}>{t.ok ? "PASS" : "FAIL"} · {t.name}</li>
            ))}
          </ul>
        </Card> */}

        <footer className="text-center text-xs text-gray-500 pt-6 pb-10">MVP build · local-only · refresh safe · © DirectorDash</footer>
      </main>
    </div>
  );
}
