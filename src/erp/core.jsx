import React, { createContext, useContext, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  Plus, Pencil, Trash2, X, Download, Search, Settings, Send, Check, Clock,
  MessageSquare, ListChecks, ChevronDown, ChevronUp, Flag, ChevronRight , Lock } from 'lucide-react';

// =========================================================================
// SHARED CONTEXT — App.jsx provides data + actions to every department page
// =========================================================================
export const ERPContext = createContext(null);
export const useERP = () => useContext(ERPContext);

// =========================================================================
// HELPERS
// =========================================================================
export const num = (v) => Number(v || 0);
export const money = (v) => `৳${Math.round(num(v)).toLocaleString('en-IN')}`;
export const fmtNum = (v) => Math.round(num(v)).toLocaleString('en-IN');
export const pct = (a, b) => (num(b) > 0 ? Math.round((num(a) / num(b)) * 100) : 0);
export const localDateStr = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
export const shiftDate = (ds, delta) => {
  const [y, m, d] = ds.split('-').map(Number);
  return localDateStr(new Date(y, m - 1, d + delta));
};
export const nowTime = () => new Date().toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit' });
export const nowHM = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
export const minutesBetween = (a, b) => {
  if (!a || !b) return 0;
  const [h1, m1] = a.split(':').map(Number);
  const [h2, m2] = b.split(':').map(Number);
  return Math.max(0, (h2 * 60 + m2) - (h1 * 60 + m1));
};
export const fmtDuration = (mins) => {
  if (!mins) return '—';
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return h ? `${h}ঘ ${m}মি` : `${m} মিনিট`;
};
export const isDoneStatus = (s) => s === 'Done' || s === 'Completed';
export const cleanNo = (c) => String(c || '').replace(/^\d+\.\s*/, '');

// Assignment meta lives inside the task title: [FROM:id] [DUE:date] [TO:person] [Priority]
export const parseTask = (task) => {
  const raw = task.title || '';
  const date = (raw.match(/^\[(\d{4}-\d{2}-\d{2})\]/) || [])[1] || (task.created_at ? localDateStr(new Date(task.created_at)) : '');
  const from = (raw.match(/\[FROM:([^\]]+)\]/) || [])[1] || '';
  const due = (raw.match(/\[DUE:([^\]]+)\]/) || [])[1] || '';
  const to = (raw.match(/\[TO:([^\]]+)\]/) || [])[1] || '';
  const prio = (raw.match(/\[(Urgent|High|Normal)\]/) || [])[1] || '';
  const text = raw
    .replace(/^\[\d{4}-\d{2}-\d{2}\]\s*/, '')
    .replace(/\[(FROM|DUE|TO):[^\]]*\]\s*/g, '')
    .replace(/\[(Urgent|High|Normal)\]\s*/, '')
    .trim();
  return { ...task, date, from, due, to, prio, text };
};

export const downloadCsv = (filename, header, rows) => {
  const esc = (v) => {
    const s = v === null || v === undefined ? '' : String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.map(esc).join(','), ...rows.map(r => r.map(esc).join(','))];
  const blob = new Blob(['﻿' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; a.click();
  URL.revokeObjectURL(url);
};

// =========================================================================
// EXTRA CSS (appended after the main ENTERPRISE_CSS)
// =========================================================================
export const THEME_CSS = `
  .x-lock { display: inline-flex; align-items: center; gap: 4px; font-size: 11px; font-weight: 700; color: #64748B; background: #F1F5F9; border: 1px solid #E2E8F0; border-radius: 999px; padding: 3px 9px; }
  .x-lock-note { display: flex; align-items: center; gap: 8px; font-size: 12.5px; font-weight: 600; color: #92400E; background: #FFFBEB; border: 1px solid #FDE68A; border-radius: 10px; padding: 8px 12px; margin-bottom: 10px; }

  /* ===== Theme 2.0 — layered depth (Polaris-style), glass topbar, refined navigation ===== */
  :root {
    --bg: #F2F5FA;
    --border: #E4E9F1;
    --primary: #2563EB; --primary-hover: #1D4ED8; --primary-soft: #EBF1FF;
    --radius: 16px;
    --shadow: 0 0 0 1px rgba(15,23,42,.035), 0 1px 2px rgba(15,23,42,.05), 0 10px 28px -16px rgba(15,23,42,.18);
    --shadow-lg: 0 0 0 1px rgba(15,23,42,.04), 0 2px 6px rgba(15,23,42,.06), 0 28px 56px -28px rgba(15,23,42,.35);
    --bevel: inset 0 1px 0 rgba(255,255,255,.85);
  }
  html, body, #root { background: radial-gradient(1200px 500px at 85% -120px, rgba(37,99,235,.09), transparent 60%), radial-gradient(900px 420px at -10% 0%, rgba(16,185,129,.06), transparent 60%), var(--bg) !important; background-attachment: fixed !important; }
  html, body, #root { overflow-x: clip !important; } /* hidden would stop the sidebar from staying in place */
  .card, .x-kpi, .x-mini-tabs, .page-header { box-shadow: var(--shadow), var(--bevel); border-color: var(--border); }
  .card:hover { box-shadow: var(--shadow-lg), var(--bevel); }
  .card-title { font-size: 15.5px; letter-spacing: -.005em; }

  /* sidebar */
  .sidebar { width: 262px; background: linear-gradient(180deg, #0A1830 0%, #0C1E3D 55%, #0A1730 100%); box-shadow: inset -1px 0 0 rgba(255,255,255,.05); }
  .sidebar-brand { padding: 20px 18px; border-bottom: 1px solid rgba(255,255,255,.06); }
  .nav-group-label { color: #6F86A8; font-size: 10px; letter-spacing: .12em; padding: 16px 12px 6px; }
  .nav-item { position: relative; padding: 9px 12px; border-radius: 11px; color: #B8C6DB; font-weight: 600; font-size: 13px; transition: background .18s, color .18s, transform .18s; }
  .nav-item svg { opacity: .85; }
  .nav-item:hover { background: rgba(255,255,255,.06); color: #fff; transform: translateX(2px); }
  .nav-item.active { background: linear-gradient(90deg, rgba(59,130,246,.32), rgba(59,130,246,.08)); color: #fff; box-shadow: inset 0 0 0 1px rgba(96,165,250,.28); }
  .nav-item.active::before { content: ''; position: absolute; left: -12px; top: 8px; bottom: 8px; width: 4px; border-radius: 0 4px 4px 0; background: linear-gradient(180deg, #60A5FA, #2563EB); box-shadow: 0 0 12px rgba(96,165,250,.9); }
  .nav-item.active svg { opacity: 1; color: #93C5FD; }
  .nav-item.locked { color: #4F6485; }
  .sidebar-scroll::-webkit-scrollbar { width: 6px; } .sidebar-scroll::-webkit-scrollbar-thumb { background: rgba(255,255,255,.12); border-radius: 6px; }
  .sidebar-foot { background: rgba(0,0,0,.18); border-top: 1px solid rgba(255,255,255,.06); padding: 14px; }
  .x-user { display: flex; align-items: center; gap: 10px; padding: 8px; border-radius: 12px; background: rgba(255,255,255,.05); border: 1px solid rgba(255,255,255,.07); margin-bottom: 10px; }
  .x-user-av { width: 36px; height: 36px; border-radius: 10px; flex-shrink: 0; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 13px; color: #fff; background: linear-gradient(135deg, #3B82F6, #8B5CF6); box-shadow: 0 6px 14px -6px rgba(99,102,241,.9); font-family: var(--font-num); }
  .x-user-txt { min-width: 0; display: flex; flex-direction: column; }
  .x-user-txt b { color: #fff; font-size: 13px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .x-user-txt small { color: #8EA3C0; font-size: 11px; }
  .x-user-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
  .x-user-actions button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 8px; border-radius: 10px; border: 1px solid rgba(255,255,255,.12); background: transparent; color: #C9D6EA; font-weight: 700; font-size: 12px; cursor: pointer; font-family: inherit; transition: background .15s, color .15s; }
  .x-user-actions button:hover { background: rgba(255,255,255,.08); color: #fff; }
  .x-user-actions button.out { border-color: rgba(248,113,113,.35); color: #FCA5A5; }
  .x-user-actions button.out:hover { background: #DC2626; color: #fff; border-color: #DC2626; }

  /* glass topbar */
  .topbar { background: rgba(255,255,255,.72); backdrop-filter: saturate(170%) blur(14px); -webkit-backdrop-filter: saturate(170%) blur(14px); border-bottom: 1px solid rgba(15,23,42,.07); padding: 12px 28px; }
  .crumbs strong { font-size: 14px; }

  /* buttons & inputs */
  .btn { border-radius: 11px; }
  .btn-primary { background: linear-gradient(180deg, #3B82F6, #2563EB); box-shadow: 0 1px 0 rgba(255,255,255,.25) inset, 0 6px 14px -8px rgba(37,99,235,.9); }
  .btn-primary:hover { background: linear-gradient(180deg, #2563EB, #1D4ED8); box-shadow: 0 1px 0 rgba(255,255,255,.2) inset, 0 10px 20px -10px rgba(37,99,235,1); }
  .btn-ghost { background: #fff; border-color: #DCE3EC; box-shadow: 0 1px 2px rgba(15,23,42,.05); }
  .btn-ghost:hover { background: #F7F9FC; border-color: #C9D3E0; }
  .btn-dark { background: linear-gradient(180deg, #1B2B48, #0B1F3A); }
  .input { background: #fff; border-color: #D9E1EB; border-radius: 11px; transition: border-color .15s, box-shadow .15s; }
  .input:hover { border-color: #C3CEDC; }
  .input:focus { border-color: #3B82F6; box-shadow: 0 0 0 4px rgba(59,130,246,.15); }

  /* tables */
  .table-wrap { border-radius: 14px; border-color: var(--border); background: #fff; }
  .erp-table thead th { background: #F7F9FC; color: #64748B; font-size: 11px; letter-spacing: .07em; border-bottom: 1px solid var(--border); padding: 12px 14px; }
  .erp-table tbody tr { transition: background .12s; }
  .erp-table tbody tr:nth-child(even) { background: transparent; }
  .erp-table tbody tr:hover { background: #F4F8FF; }
  .erp-table tbody td { border-bottom-color: #EEF2F7; padding: 11px 14px; }

  /* hero (boss dashboard) */
  .hero { background: radial-gradient(600px 300px at 90% -40%, rgba(96,165,250,.55), transparent 60%), radial-gradient(500px 260px at 10% 130%, rgba(139,92,246,.45), transparent 60%), linear-gradient(125deg, #0A1830 0%, #13305E 60%, #1D4ED8 130%); border-radius: 22px; padding: 30px 32px; box-shadow: 0 30px 60px -30px rgba(10,24,48,.8); }
  .hero::after { content: ''; position: absolute; inset: 0; background-image: linear-gradient(rgba(255,255,255,.05) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.05) 1px, transparent 1px); background-size: 28px 28px; mask-image: linear-gradient(90deg, transparent, #000 60%); pointer-events: none; }
  .hero > * { position: relative; z-index: 1; }
  .hero-chip { background: rgba(255,255,255,.09); border-color: rgba(255,255,255,.16); backdrop-filter: blur(8px); border-radius: 16px; transition: transform .2s, background .2s; }
  .hero-chip:hover { transform: translateY(-2px); background: rgba(255,255,255,.14); }

  /* KPI spark */
  .x-kpi-row { display: flex; align-items: flex-end; justify-content: space-between; gap: 4px 8px; flex-wrap: wrap; min-width: 0; }
  .x-spark { flex-shrink: 0; margin-bottom: 2px; }
  .x-spark-line { stroke-dasharray: 400; stroke-dashoffset: 400; animation: x-draw 1.2s .2s ease forwards; }
  @keyframes x-draw { to { stroke-dashoffset: 0; } }

  /* tabs, badges, misc polish */
  .x-mini-tabs { background: rgba(255,255,255,.85); backdrop-filter: blur(8px); }
  .badge { border-radius: 999px; }
  .x-empty { border-radius: 14px; }
  ::selection { background: rgba(37,99,235,.18); }
  @media (prefers-reduced-motion: reduce) { .x-spark-line { animation: none; stroke-dashoffset: 0; } .nav-item:hover { transform: none; } }
  /* ===== Theme 3.0 — elevation tokens, layered surfaces (Atlassian / Material 3 / Polaris research) ===== */
  :root {
    --canvas: #F3F5F9;              /* page: off-white, not pure white */
    --surface-raised: #FFFFFF;      /* cards */
    --surface-sunken: #F6F8FB;      /* panels inside cards (forms, tables, lists) */
    --surface-overlay: #FFFFFF;     /* modals, menus */
    --elev-0: 0 0 0 1px rgba(15,23,42,.06);
    --elev-1: 0 0 0 1px rgba(15,23,42,.05), 0 1px 2px rgba(15,23,42,.06), 0 2px 6px -2px rgba(15,23,42,.06);
    --elev-2: 0 0 0 1px rgba(15,23,42,.05), 0 2px 4px rgba(15,23,42,.05), 0 12px 24px -12px rgba(30,41,82,.22);
    --elev-3: 0 0 0 1px rgba(15,23,42,.06), 0 8px 16px -6px rgba(15,23,42,.12), 0 32px 64px -24px rgba(30,41,82,.38);
    --hl: inset 0 1px 0 rgba(255,255,255,.9);
    --ease: cubic-bezier(.2,.8,.2,1);
    --bg: var(--canvas);
  }
  html, body, #root { background: radial-gradient(1100px 460px at 90% -160px, rgba(37,99,235,.08), transparent 60%), var(--canvas) !important; }
  body { -webkit-font-smoothing: antialiased; text-rendering: optimizeLegibility; }

  /* numbers line up in columns (tabular figures, like Stripe) */
  .num, .x-kpi-val, .x-proc-num, .x-buy-qty, .erp-table td, .x-vs .big { font-variant-numeric: tabular-nums; font-feature-settings: "tnum" 1; }

  /* level 1: cards rest flat-ish, lift on hover */
  .card { background: var(--surface-raised); border: 1px solid rgba(15,23,42,.06); border-radius: 18px; box-shadow: var(--elev-1), var(--hl); transition: box-shadow .25s var(--ease), transform .25s var(--ease); }
  .card:hover { box-shadow: var(--elev-2), var(--hl); transform: none; }
  .x-kpi { border-radius: 18px; border: 1px solid rgba(15,23,42,.06); box-shadow: var(--elev-1), var(--hl); }
  .x-kpi::before { content: ''; position: absolute; left: 16px; right: 16px; top: 0; bottom: auto; width: auto; height: 3px; border-radius: 0 0 4px 4px; background: var(--k, var(--primary)); opacity: .85; }
  .x-kpi:hover { box-shadow: var(--elev-2), var(--hl); transform: translateY(-2px); }

  /* level -1: sunken panels inside cards */
  .card .x-form { background: var(--surface-sunken); border: 1px solid rgba(15,23,42,.06); border-style: solid; box-shadow: inset 0 1px 2px rgba(15,23,42,.04); border-radius: 14px; }
  .card .table-wrap { border: 1px solid rgba(15,23,42,.07); box-shadow: none; border-radius: 14px; }
  .erp-table thead th { position: sticky; top: 0; z-index: 2; background: #F8FAFC; backdrop-filter: blur(6px); }
  .erp-table tfoot td { background: #F8FAFC; font-weight: 800; border-top: 1px solid rgba(15,23,42,.08); }

  /* level 3: overlays */
  .x-modal-bg { background: rgba(15,23,42,.42); backdrop-filter: blur(6px); -webkit-backdrop-filter: blur(6px); }
  .x-modal { background: var(--surface-overlay); border-radius: 20px; box-shadow: var(--elev-3); border: 1px solid rgba(15,23,42,.06); }

  /* page header: quiet surface with an accent edge */
  .page-header { border-radius: 20px; box-shadow: var(--elev-1), var(--hl); border: 1px solid rgba(15,23,42,.06); }
  .page-header::before { content: ''; position: absolute; left: 0; top: 14px; bottom: 14px; width: 4px; border-radius: 0 4px 4px 0; background: linear-gradient(180deg, #60A5FA, #2563EB); }
  .page-header h1, .page-header h2 { letter-spacing: -.015em; }

  /* tabs → segmented control */
  .x-mini-tabs { background: #E9EEF5; border: 1px solid rgba(15,23,42,.05); box-shadow: inset 0 1px 2px rgba(15,23,42,.06); padding: 5px; border-radius: 14px; gap: 4px; flex-wrap: wrap; overflow: visible; }
  .x-mini-tabs button { color: #475569; transition: background .2s var(--ease), color .2s, box-shadow .2s; }
  .x-mini-tabs button:hover { background: rgba(255,255,255,.6); color: #0F172A; }
  .x-mini-tabs button.on { background: #fff; color: #1D4ED8; box-shadow: var(--elev-1); }
  .x-mini-tabs button.on .cnt { background: #EBF1FF; color: #1D4ED8; }

  /* section titles */
  .card-title { font-weight: 800; letter-spacing: -.01em; color: #0F172A; }
  .card-sub { color: #64748B; }

  /* badges: softer, outlined */
  .badge { box-shadow: inset 0 0 0 1px rgba(15,23,42,.05); font-weight: 700; }

  /* accessible focus everywhere */
  button:focus-visible, a:focus-visible, .nav-item:focus-visible { outline: 3px solid rgba(59,130,246,.45); outline-offset: 2px; }

  /* scrollbars */
  .table-wrap::-webkit-scrollbar, .content::-webkit-scrollbar { width: 8px; height: 8px; }
  .table-wrap::-webkit-scrollbar-thumb, .content::-webkit-scrollbar-thumb { background: #CBD5E1; border-radius: 8px; border: 2px solid transparent; background-clip: padding-box; }

  @media (prefers-reduced-motion: reduce) { .x-kpi:hover { transform: none; } }

`;

export const EXTRA_CSS = `
  .x-grid-3 { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; margin-bottom: 20px; }
  .x-grid-3 > .card { margin-top: 0 !important; }
  .x-kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 14px; margin-bottom: 20px; }
  .x-kpi { background: var(--surface); border: 1px solid var(--border); border-radius: 14px; box-shadow: var(--shadow); padding: 14px 16px; text-align: left; position: relative; overflow: hidden; }
  .x-kpi.click { cursor: pointer; transition: transform .12s, border-color .12s; }
  .x-kpi.click:hover { transform: translateY(-1px); border-color: #93B4F8; }
  .x-kpi::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; background: var(--k, var(--primary)); }
  .x-kpi .l { font-size: 12px; font-weight: 600; color: var(--muted); display: flex; align-items: center; gap: 6px; }
  .x-kpi .v { font-size: 24px; font-weight: 800; color: var(--text-strong); font-family: var(--font-num); margin-top: 4px; line-height: 1.2; }
  .x-kpi .s { font-size: 11.5px; color: var(--muted); margin-top: 3px; }
  .x-kpi .hint { position: absolute; right: 12px; top: 12px; font-size: 10.5px; color: var(--primary); font-weight: 700; }
  .x-modal-bg { position: fixed; inset: 0; z-index: 150; background: rgba(15,23,42,.55); display: flex; align-items: flex-start; justify-content: center; padding: 40px 16px; overflow-y: auto; }
  .x-modal { width: 100%; max-width: 640px; background: #fff; border-radius: 16px; padding: 22px; box-shadow: 0 30px 60px -20px rgba(0,0,0,.35); animation: fadeUp .18s ease; }
  .x-modal.wide { max-width: 980px; }
  .x-sec-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; }
  .x-step { display: grid; grid-template-columns: 30px 1fr auto; gap: 12px; align-items: center; padding: 10px 12px; border: 1px solid var(--border); border-radius: 12px; margin-bottom: 8px; background: #fff; }
  .x-step.done { background: #F3FBF6; border-color: #BFE5CC; }
  .x-step .no { width: 28px; height: 28px; border-radius: 8px; background: #EEF2F7; color: #475569; font-size: 12px; font-weight: 800; display: flex; align-items: center; justify-content: center; font-family: var(--font-num); }
  .x-step.done .no { background: var(--green); color: #fff; }
  .x-step .t { font-size: 13.5px; font-weight: 600; color: var(--text-strong); }
  .x-step .m { font-size: 11.5px; color: var(--muted); margin-top: 2px; }
  .x-chip { display: inline-flex; align-items: center; gap: 6px; padding: 7px 12px; border-radius: 999px; border: 1px solid var(--border-strong); background: #fff; font-size: 12.5px; font-weight: 700; color: var(--text-strong); cursor: pointer; }
  .x-chip.on { background: var(--navy); color: #fff; border-color: var(--navy); }
  .x-chip b { font-family: var(--font-num); }
  .x-bell { position: relative; }
  .x-bell-btn.ring { background: #FFF1F1; border-color: #FCA5A5; color: #B91C1C; }
  .x-bell-btn.ring svg { animation: x-ring 2.4s ease-in-out infinite; transform-origin: 50% 2px; }
  @keyframes x-ring { 0%, 55%, 100% { transform: rotate(0); } 5% { transform: rotate(18deg); } 10% { transform: rotate(-16deg); } 15% { transform: rotate(13deg); } 20% { transform: rotate(-10deg); } 25% { transform: rotate(6deg); } 30% { transform: rotate(-3deg); } }
  .x-bell .dot { animation: x-pop .5s cubic-bezier(.3,1.6,.6,1) both; }
  .x-bell .dot::after { content: ''; position: absolute; inset: -2px; border-radius: 999px; border: 2px solid #E11D24; animation: x-pulse 1.6s ease-out infinite; }
  @keyframes x-pop { from { transform: scale(0); } to { transform: scale(1); } }
  @keyframes x-pulse { from { transform: scale(1); opacity: .9; } to { transform: scale(2.1); opacity: 0; } }
  .x-drop-veil { position: fixed; inset: 0; z-index: 89; }
  .x-drop-tabs { display: flex; gap: 4px; padding: 8px 10px; border-bottom: 1px solid var(--border); background: #F8FAFC; }
  .x-drop-tabs button { flex: 1; border: 0; background: transparent; padding: 7px 8px; border-radius: 8px; font-size: 12px; font-weight: 700; color: var(--muted); cursor: pointer; font-family: inherit; }
  .x-drop-tabs button.on { background: #fff; color: var(--text-strong); box-shadow: 0 1px 3px rgba(15,23,42,.12); }
  .x-drop-tabs b { display: inline-block; min-width: 18px; padding: 0 5px; margin-left: 4px; border-radius: 999px; background: #E11D24; color: #fff; font-size: 10.5px; font-family: var(--font-num); }
  .x-live-dot { width: 8px; height: 8px; border-radius: 50%; background: #E11D24; box-shadow: 0 0 0 3px rgba(225,29,36,.18); }
  .x-alert-bg { position: fixed; inset: 0; z-index: 300; background: rgba(15,23,42,.45); backdrop-filter: blur(3px); display: flex; align-items: flex-start; justify-content: center; padding: 9vh 16px 16px; animation: x-fade .2s ease both; }
  .x-alert { width: 100%; max-width: 520px; background: #fff; border-radius: 20px; padding: 28px 26px 22px; box-shadow: 0 40px 80px -24px rgba(15,23,42,.55); text-align: center; animation: x-drop-in .45s cubic-bezier(.2,1.4,.5,1) both; }
  .x-alert-icon { width: 62px; height: 62px; margin: 0 auto 12px; border-radius: 18px; display: flex; align-items: center; justify-content: center; color: #fff; background: linear-gradient(135deg, #EF4444, #B91C1C); box-shadow: 0 12px 24px -10px rgba(185,28,28,.7); }
  .x-alert-icon svg { animation: x-ring 1.6s ease-in-out infinite; transform-origin: 50% 2px; }
  .x-alert-title { font-size: 19px; font-weight: 800; color: var(--text-strong); margin-bottom: 14px; }
  .x-alert-list { display: grid; gap: 8px; margin-bottom: 18px; text-align: left; max-height: 46vh; overflow-y: auto; }
  .x-alert-item { padding: 12px 14px; border-radius: 12px; background: #F8FAFC; border: 1px solid var(--border); }
  @keyframes x-fade { from { opacity: 0; } to { opacity: 1; } }
  @keyframes x-drop-in { from { opacity: 0; transform: translateY(-24px) scale(.96); } to { opacity: 1; transform: none; } }
  .x-search-btn { display: inline-flex; align-items: center; gap: 8px; height: 38px; padding: 0 12px; border-radius: 10px; border: 1px solid var(--border-strong); background: #F8FAFC; color: var(--muted); font-size: 12.5px; font-weight: 600; cursor: pointer; font-family: inherit; }
  .x-search-btn:hover { background: #fff; color: var(--text-strong); }
  .x-search-btn kbd, .x-pal kbd { font-family: var(--font-num); font-size: 10.5px; padding: 2px 6px; border-radius: 6px; border: 1px solid var(--border-strong); background: #fff; color: var(--muted); }
  .x-pal-bg { position: fixed; inset: 0; z-index: 310; background: rgba(15,23,42,.4); display: flex; justify-content: center; align-items: flex-start; padding: 12vh 16px; animation: x-fade .15s ease both; }
  .x-pal { width: 100%; max-width: 560px; background: #fff; border-radius: 16px; overflow: hidden; box-shadow: 0 40px 80px -24px rgba(15,23,42,.55); animation: x-drop-in .3s ease both; }
  .x-pal input { width: 100%; border: 0; border-bottom: 1px solid var(--border); padding: 16px 18px; font-size: 15px; outline: none; font-family: inherit; }
  .x-pal-list { max-height: 50vh; overflow-y: auto; padding: 6px; }
  .x-pal-item { display: flex; align-items: center; gap: 12px; width: 100%; padding: 10px 12px; border: 0; background: transparent; border-radius: 10px; cursor: pointer; text-align: left; font-family: inherit; }
  .x-pal-item.on { background: #EEF4FF; }
  .x-pal-item .ic { width: 34px; height: 34px; border-radius: 10px; background: var(--navy); color: #fff; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .x-pal-foot { padding: 8px 14px; border-top: 1px solid var(--border); font-size: 11.5px; color: var(--muted); display: flex; gap: 14px; }
  .x-seen { font-size: 11px; font-weight: 700; margin-top: 4px; }
  .x-seen.yes { color: #1D4ED8; }
  .x-seen.no { color: var(--muted); }
  @media (max-width: 760px) { .x-search-btn span, .x-search-btn kbd { display: none; } }
  @media (prefers-reduced-motion: reduce) { .x-bell-btn.ring svg, .x-alert-icon svg, .x-bell .dot::after { animation: none; } }
  .x-bell .dot { position: absolute; top: -6px; right: -6px; min-width: 19px; height: 19px; padding: 0 5px; border-radius: 999px; background: #E11D24; color: #fff; font-size: 11px; font-weight: 800; display: flex; align-items: center; justify-content: center; border: 2px solid #fff; font-family: var(--font-num); }
  .x-drop { position: absolute; right: 0; top: 46px; width: 380px; max-width: 92vw; background: #fff; border: 1px solid var(--border); border-radius: 14px; box-shadow: 0 24px 50px -16px rgba(15,23,42,.35); z-index: 90; overflow: hidden; }
  .x-drop-head { padding: 12px 16px; border-bottom: 1px solid var(--border); display: flex; justify-content: space-between; align-items: center; font-weight: 800; font-size: 13.5px; }
  .x-note { padding: 12px 16px; border-bottom: 1px solid var(--border); cursor: pointer; }
  .x-note:hover { background: #F8FAFC; }
  .x-note.new { background: #F1F6FF; }
  .x-banner { display: flex; align-items: center; gap: 12px; padding: 12px 16px; border-radius: 12px; background: linear-gradient(90deg, #FFF7E6, #FFFDF7); border: 1px solid #F6D68B; margin-bottom: 18px; font-size: 13px; font-weight: 600; color: #7A4B00; flex-wrap: wrap; }
  .x-notice { display: flex; gap: 10px; align-items: flex-start; padding: 10px 14px; border-radius: 12px; background: #EEF4FF; border: 1px solid #C7D7FB; margin-bottom: 10px; font-size: 13px; }
  .x-split { display: grid; grid-template-columns: minmax(0, 1.5fr) minmax(0, 1fr); gap: 20px; margin-bottom: 20px; }
  .x-split > .card { margin-top: 0 !important; }
  .x-vs { display: flex; align-items: baseline; gap: 6px; }
  .x-vs .big { font-size: 30px; font-weight: 800; font-family: var(--font-num); color: var(--text-strong); }
  .x-vs .of { font-size: 14px; font-weight: 700; color: var(--muted); font-family: var(--font-num); }
  .x-progress { height: 12px; background: #E8EDF4; border-radius: 999px; overflow: hidden; margin-top: 10px; }
  .x-progress > div { height: 100%; border-radius: 999px; background: linear-gradient(90deg, #1D4ED8, #38BDF8); transition: width .4s; }
  .x-progress.green > div { background: linear-gradient(90deg, #15803D, #4ADE80); }
  .x-progress.amber > div { background: linear-gradient(90deg, #B45309, #FBBF24); }
  .x-progress.red > div { background: linear-gradient(90deg, #B91C1C, #F87171); }
  .x-list-row { display: flex; justify-content: space-between; align-items: center; gap: 10px; padding: 9px 0; border-bottom: 1px dashed var(--border); font-size: 13px; }
  .x-list-row:last-child { border-bottom: none; }
  .x-mini-tabs { display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 18px; background: #fff; border: 1px solid var(--border); border-radius: 14px; padding: 6px; box-shadow: var(--shadow); }
  .x-mini-tabs button { border: none; background: transparent; padding: 9px 16px; border-radius: 10px; font-weight: 700; font-size: 13px; color: var(--muted); cursor: pointer; display: inline-flex; align-items: center; gap: 7px; }
  .x-mini-tabs button.on { background: var(--primary); color: #fff; }
  .x-mini-tabs button .cnt { background: rgba(0,0,0,.08); padding: 1px 7px; border-radius: 999px; font-size: 11px; font-family: var(--font-num); }
  .x-mini-tabs button.on .cnt { background: rgba(255,255,255,.25); }
  .x-person { display: flex; align-items: center; gap: 10px; padding: 8px 10px; border-radius: 10px; border: 1px solid var(--border); background: #fff; }
  .x-avatar { width: 32px; height: 32px; border-radius: 50%; display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 12.5px; color: #fff; flex-shrink: 0; }
  .x-people { display: grid; grid-template-columns: repeat(auto-fill, minmax(220px, 1fr)); gap: 8px; }
  .x-form { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; align-items: end; padding: 14px; background: var(--surface-2); border: 1px dashed var(--border-strong); border-radius: 12px; margin-bottom: 14px; }
  .x-form .wide { grid-column: 1 / -1; }
  .x-icon-btn { background: #EEF2F7; color: #334155; border: none; border-radius: 8px; padding: 6px 8px; cursor: pointer; display: inline-flex; align-items: center; }
  .x-icon-btn:hover { background: #E2E8F0; }
  .x-icon-btn.red { background: var(--red-soft); color: var(--red); }
  .x-icon-btn.green { background: var(--green-soft); color: var(--green); }
  .x-icon-btn.blue { background: var(--primary-soft); color: var(--primary); }
  .x-empty { padding: 26px; text-align: center; color: var(--muted); font-size: 13px; background: var(--surface-2); border-radius: 12px; }
  .x-dept-tile { padding: 14px; border-radius: 14px; border: 1px solid var(--border); background: #fff; cursor: pointer; text-align: left; display: flex; flex-direction: column; gap: 8px; width: 100%; }
  .x-dept-tile:hover { border-color: #93B4F8; box-shadow: var(--shadow); }
  .x-tile-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(250px, 1fr)); gap: 12px; }
  .x-status-dot { width: 8px; height: 8px; border-radius: 50%; display: inline-block; }
  .x-code-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 10px; }
  .x-code { border: 1px solid var(--border); border-radius: 12px; padding: 10px 12px; background: #fff; }
  .x-code .c { font-size: 12px; font-weight: 800; color: var(--primary); font-family: var(--font-num); }
  .x-code .q { font-size: 20px; font-weight: 800; font-family: var(--font-num); color: var(--text-strong); }
  .studio-stack .page-header { background: linear-gradient(120deg, #0B1F3A, #1B3A68); padding: 20px 22px; border-radius: 18px; margin-bottom: 0; }
  .studio-stack .page-header .page-title { color: #fff !important; }
  .studio-stack .page-header .page-sub { color: #B9C7DC; }
  .studio-stack .page-header .page-icon { background: rgba(255,255,255,.12); color: #fff; }
  .studio-stack .studio-panel { border-radius: 18px; }
  .studio-task-card { border-radius: 14px; box-shadow: 0 1px 2px rgba(15,23,42,.04); transition: box-shadow .15s; }
  .studio-task-card:hover { box-shadow: 0 8px 22px -12px rgba(15,23,42,.25); }
  @media (max-width: 1100px) { .x-split { grid-template-columns: 1fr; } }
  /* ===== Motion & refreshed look ===== */
  @keyframes x-rise { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: none; } }
  @keyframes x-grow { from { transform: scaleX(0); } to { transform: scaleX(1); } }
  @keyframes x-num { from { opacity: 0; transform: translateY(6px); filter: blur(2px); } to { opacity: 1; transform: none; filter: none; } }
  .content .card, .content .x-kpi, .content .x-mini-tabs, .content .page-header, .content .x-guide { animation: x-rise .45s cubic-bezier(.2,.8,.2,1) both; }
  .x-kpis > :nth-child(1) { animation-delay: .03s; } .x-kpis > :nth-child(2) { animation-delay: .08s; } .x-kpis > :nth-child(3) { animation-delay: .13s; }
  .x-kpis > :nth-child(4) { animation-delay: .18s; } .x-kpis > :nth-child(5) { animation-delay: .23s; } .x-kpis > :nth-child(6) { animation-delay: .28s; }
  .x-kpis > :nth-child(7) { animation-delay: .33s; } .x-kpis > :nth-child(8) { animation-delay: .38s; }
  .card { transition: box-shadow .2s, transform .2s, border-color .2s; }
  .btn { transition: transform .12s, box-shadow .15s, background .15s, color .15s, border-color .15s; }
  .btn:active { transform: scale(.97); }
  .x-progress > div { transform-origin: left; animation: x-grow .9s cubic-bezier(.2,.8,.2,1) both; }

  .page-header { position: relative; overflow: hidden; background: linear-gradient(120deg, #FFFFFF 0%, #F3F7FF 60%, #EAF1FF 100%); border: 1px solid var(--border); border-radius: 18px; padding: 18px 22px; box-shadow: var(--shadow); }
  .page-header::after { content: ''; position: absolute; right: -60px; top: -80px; width: 240px; height: 240px; border-radius: 50%; background: radial-gradient(circle, rgba(37,99,235,.14), transparent 70%); pointer-events: none; }
  .page-header .page-icon { width: 50px; height: 50px; border-radius: 14px; background: linear-gradient(135deg, #2563EB, #1E3A8A); color: #fff; box-shadow: 0 10px 20px -10px rgba(30,58,138,.8); }
  .page-header .page-title { font-size: 21px; letter-spacing: -.01em; }

  .x-kpi { padding: 16px 16px 14px; border-radius: 16px; background: linear-gradient(180deg, color-mix(in srgb, var(--k) 6%, #fff) 0%, #fff 70%); transition: transform .2s, box-shadow .2s, border-color .2s; }
  .x-kpi::before { left: 0; right: 0; top: 0; bottom: auto; width: auto; height: 3px; background: linear-gradient(90deg, var(--k), color-mix(in srgb, var(--k) 40%, #fff)); }
  .x-kpi:hover { transform: translateY(-3px); box-shadow: 0 18px 32px -18px color-mix(in srgb, var(--k) 55%, transparent); }
  .x-kpi.click:hover { transform: translateY(-3px); border-color: color-mix(in srgb, var(--k) 40%, #fff); }
  .x-kpi:focus-visible { outline: 2px solid var(--k); outline-offset: 2px; }
  .x-kpi-top { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; }
  .x-kpi-ic { width: 34px; height: 34px; border-radius: 10px; display: flex; align-items: center; justify-content: center; color: var(--k); background: color-mix(in srgb, var(--k) 12%, #fff); }
  .x-kpi-dot { width: 10px; height: 10px; border-radius: 50%; background: var(--k); }
  .x-kpi .hint { position: static; display: inline-flex; align-items: center; gap: 2px; padding: 3px 8px; border-radius: 999px; background: color-mix(in srgb, var(--k) 10%, #fff); color: var(--k); font-size: 10.5px; font-weight: 800; opacity: .85; transition: opacity .15s; }
  .x-kpi.click:hover .hint { opacity: 1; }
  .x-kpi .l { font-size: 12.5px; font-weight: 700; color: #5B6B82; }
  .x-kpi .v { font-size: 27px; margin-top: 2px; letter-spacing: -.01em; animation: x-num .5s ease both; }

  .x-mini-tabs { flex-wrap: nowrap; overflow-x: auto; scrollbar-width: thin; padding: 6px; border-radius: 16px; }
  .x-mini-tabs button { white-space: nowrap; transition: background .2s, color .2s, box-shadow .2s; }
  .x-mini-tabs button:hover:not(.on) { background: #F1F5FB; color: var(--text-strong); }
  .x-mini-tabs button.on { background: linear-gradient(135deg, #2563EB, #1D4ED8); box-shadow: 0 8px 16px -8px rgba(29,78,216,.8); }

  .x-guide { margin-bottom: 18px; border-radius: 16px; padding: 14px 16px; background: linear-gradient(120deg, #FFFBEB, #FFF7E0); border: 1px solid #FBE3A6; }
  .x-guide-head { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; font-size: 13.5px; color: #7A4B00; }
  .x-guide-head button { border: 0; background: transparent; color: #9A6B10; font-weight: 700; font-size: 12px; cursor: pointer; font-family: inherit; }
  .x-guide-steps { display: grid; grid-template-columns: repeat(auto-fit, minmax(220px, 1fr)); gap: 10px; }
  .x-guide-step { display: flex; gap: 10px; align-items: flex-start; background: #fff; border: 1px solid #F6E2B3; border-radius: 12px; padding: 10px 12px; animation: x-rise .45s ease both; }
  .x-guide-step span { width: 26px; height: 26px; flex-shrink: 0; border-radius: 50%; background: #F59E0B; color: #fff; font-weight: 800; font-size: 13px; display: flex; align-items: center; justify-content: center; font-family: var(--font-num); }
  .x-guide-step p { margin: 0; font-size: 12.8px; line-height: 1.5; color: #4A3B17; font-weight: 600; }
  .x-guide-pill { margin-bottom: 14px; border: 1px dashed #F2C66D; background: #FFFBEB; color: #8A5A00; font-weight: 700; font-size: 12.5px; padding: 6px 12px; border-radius: 999px; cursor: pointer; font-family: inherit; }

  .x-inbox { border: 1px solid #F6D68B !important; background: linear-gradient(180deg, #FFFCF3, #fff 40%); position: relative; }
  .x-inbox::before { content: ''; position: absolute; left: 0; top: 0; bottom: 0; width: 4px; border-radius: 18px 0 0 18px; background: linear-gradient(180deg, #F59E0B, #EF4444); }
  .x-inbox-head { display: flex; gap: 12px; align-items: center; margin-bottom: 8px; }
  .x-inbox-ic { width: 40px; height: 40px; border-radius: 12px; background: #FEF3C7; display: flex; align-items: center; justify-content: center; font-size: 19px; animation: x-ring 2.6s ease-in-out infinite; }
  .x-count { display: inline-block; min-width: 22px; padding: 1px 7px; margin-left: 6px; border-radius: 999px; background: #EF4444; color: #fff; font-size: 12px; text-align: center; font-family: var(--font-num); vertical-align: middle; }
  .x-inbox .x-list-row { padding: 12px 4px; }

  @media (prefers-reduced-motion: reduce) {
    .content .card, .content .x-kpi, .content .x-mini-tabs, .content .page-header, .content .x-guide, .x-guide-step, .x-kpi .v, .x-progress > div, .x-inbox-ic { animation: none !important; }
  }
  @media print {
    .sidebar, .topbar, .cal-bar, .no-print, .x-mini-tabs, .hero, .x-banner, .x-notice, .toast { display: none !important; }
    body, #root, .app-shell, .main-col { background: #fff !important; display: block !important; }
    .content { padding: 0 !important; max-width: none !important; }
    .card, .x-kpi { box-shadow: none !important; break-inside: avoid; }
    .table-wrap { max-height: none !important; overflow: visible !important; }
    .x-split, .x-grid-3, .grid-2 { grid-template-columns: 1fr 1fr !important; }
    * { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
`;

// Keeps one broken section from blanking the whole app
export class SafeArea extends React.Component {
  constructor(p) { super(p); this.state = { err: null }; }
  static getDerivedStateFromError(err) { return { err }; }
  componentDidUpdate(prev) { if (prev.resetKey !== this.props.resetKey && this.state.err) this.setState({ err: null }); }
  render() {
    if (this.state.err) {
      return (
        <div className="card" style={{ textAlign: 'center', padding: 40 }}>
          <div style={{ fontSize: 30 }}>⚠️</div>
          <div className="card-title" style={{ marginTop: 8 }}>এই অংশটি লোড করতে সমস্যা হয়েছে</div>
          <div className="card-sub" style={{ margin: '6px 0 14px' }}>{String(this.state.err.message || this.state.err)}</div>
          <button type="button" className="btn btn-primary" onClick={() => this.setState({ err: null })}>আবার চেষ্টা করুন</button>
        </div>
      );
    }
    return this.props.children;
  }
}

// Simple "how to use this page" guide, shown on top of every department
const GUIDES = {
  dashboard: ['উপরের কার্ডে আজকের হাজিরা, প্রোডাকশন ও সেল দেখুন — কার্ডে ক্লিক করলে নামসহ বিস্তারিত', '"কাজ দিন" বাটন দিয়ে যেকোনো ডিপার্টমেন্ট বা ব্যক্তিকে কাজ পাঠান', '"রিপোর্ট সেন্টার" ট্যাবে যেকোনো রিপোর্ট প্রিন্ট বা ডাউনলোড করুন'],
  admin: ['সকালে হাজিরা শিটে সবার আসার সময় দিন — দেরি হলে Late নিজে বসে যাবে', 'নিচে "হাজিরা সেভ করুন" চাপুন', 'ছুটি, রিকুইজিশন ও নোটিশ নিচের ট্যাবগুলো থেকে দিন'],
  manager: ['"১৮-পয়েন্ট ফলো-আপ" ট্যাবে প্রতিটা কাজ শেষ হলে ✓ চাপুন', 'কাজ মনিটরে লাল (ডেডলাইন পার) কাজগুলোর ফলো-আপ নিন', 'অ্যাপ্রুভাল ট্যাবে ছুটি ও কেনাকাটার অনুরোধ অনুমোদন দিন'],
  head_sales: ['ওভারভিউতে সব অপারেশনের আজকের অবস্থা দেখুন', 'ফলো-আপ চেকলিস্টের প্রতিটা ধাপ শেষ হলে ✓ চাপুন', 'টিমের কাজ মনিটর থেকে পিছিয়ে থাকা কাজের ফলো-আপ নিন'],
  senior_accounts: ['প্রতিদিনের আয় ও খরচ "আয়" / "খরচ" ট্যাবে এন্ট্রি দিন', 'কুরিয়ার, ভেন্ডর আর স্যালারি নিজ নিজ ট্যাবে যোগ করুন', 'মাস শেষে "মাসিক সামারি" বা "রিপোর্ট" থেকে CSV/PDF নিন'],
  creative_it: ['আজকের ভিডিও/ডিজাইনের কাজ যোগ করুন', 'কাজ শেষ হলে ফাইল আপলোড করে স্ট্যাটাস বদলান', 'বস অ্যাপ্রুভ করলে ফাইল ফাইনাল হবে'],
  marketing: ['"১৮-পয়েন্ট ফলো-আপ" — প্রতিটা কাজ শেষ হলে ✓ চাপুন', '"কনটেন্ট ক্যালেন্ডার"-এ পোস্টের প্ল্যান দিন, "অ্যাড ক্যাম্পেইন"-এ খরচ ও সেল লিখুন', 'দিন শেষে "পেজ রিপোর্ট" দিন — বস রিপোর্ট দেখতে পাবেন'],
  cc_coordinator: ['সেলস ড্যাশবোর্ডে আজ ও গতকালের সেল দেখুন', 'প্রতিটা ফলো-আপ ধাপ শেষ হলে ✓ চাপুন', 'অর্ডার হ্যান্ডওভার ট্যাবে অর্ডার বুঝে নিন'],
  cc_leader_morning: ['প্রতি ঘণ্টার ফলো-আপ ধাপ সময়মতো ✓ করুন — দেরি হলে লাল দেখাবে', '"সেলস এন্ট্রি" ট্যাবে প্রতিজন এজেন্টের অর্ডার ও সেল লিখুন', 'শিফট শেষে সেলস রিপোর্ট চেক করুন'],
  cc_leader_evening: ['প্রতি ঘণ্টার ফলো-আপ ধাপ সময়মতো ✓ করুন — দেরি হলে লাল দেখাবে', '"সেলস এন্ট্রি" ট্যাবে প্রতিজন এজেন্টের অর্ডার ও সেল লিখুন', 'শিফট শেষে সেলস রিপোর্ট চেক করুন'],
  reception: ['কেউ বাইরে গেলে নাম ও কারণ দিয়ে "বের হলো" এন্ট্রি দিন', 'ফিরে এলে তালিকা থেকে "ফিরেছে" চাপুন — সময় নিজে হিসাব হবে', 'ভিজিটর ও পার্সেল নিজ নিজ ট্যাবে লিখুন'],
  factory: ['সকালে "সেলাই / ফিনিশিং / প্রিন্ট" ট্যাবে আজকের টার্গেট দিন, দিন শেষে অর্জন লিখুন', 'তৈরি মাল "ওয়্যারহাউসে পাঠানো" ট্যাবে কোড ও সাইজ অনুযায়ী পিস দিয়ে পাঠান — ওয়্যারহাউস রিসিভ করবে', 'বাইরে কাজ দিলে "বাইরে কন্ট্রাক্ট", কিছু কিনলে "পারচেস" ট্যাবে লিখুন'],
  warehouse: ['Open "Receive", count what the factory sent, and click once to add it to stock', 'Open "Orders" and enter the invoice, code and size — the pieces come out of stock', 'Open "Returns" when goods come back — they are added to stock again'],
  fabric_stock: ['নতুন কাপড় এলে "কাপড় যোগ করুন" দিয়ে এন্ট্রি দিন', 'কাপড় কাটিংয়ে দিলে "ব্যবহার" এন্ট্রিতে গজ, ওয়েস্টেজ, প্রোডাক্ট ও পিস লিখুন — স্টক নিজে কমবে', 'লাল দাগের লটগুলো শেষের পথে — সময়মতো অর্ডার দিন'],
};
export function DeptGuide({ deptId }) {
  const steps = GUIDES[deptId];
  const key = `swerp_guide_${deptId}`;
  const [open, setOpen] = useState(() => { try { return localStorage.getItem(key) !== 'closed'; } catch (e) { return true; } });
  if (!steps) return null;
  const english = deptId === 'warehouse';
  const toggle = () => { const n = !open; setOpen(n); try { localStorage.setItem(key, n ? 'open' : 'closed'); } catch (e) { /* ignore */ } };
  if (!open) {
    return <button type="button" className="x-guide-pill no-print" onClick={toggle}>💡 {english ? 'How to use this page' : 'এই পেজ কীভাবে ব্যবহার করবেন?'}</button>;
  }
  return (
    <div className="x-guide no-print">
      <div className="x-guide-head"><b>💡 {english ? 'Use this page in 3 steps' : '৩ ধাপে এই পেজ ব্যবহার করুন'}</b><button type="button" onClick={toggle}>{english ? 'Hide' : 'লুকান'} ✕</button></div>
      <div className="x-guide-steps">
        {steps.map((t, i) => <div key={i} className="x-guide-step" style={{ animationDelay: `${i * 80}ms` }}><span>{i + 1}</span><p>{t}</p></div>)}
      </div>
    </div>
  );
}

// Ctrl+K quick switcher
export function CommandPalette({ items, onPick, onClose }) {
  const [q, setQ] = useState('');
  const [idx, setIdx] = useState(0);
  const needle = q.trim().toLowerCase();
  const rank = (u) => (`${u.name} ${u.username}`.toLowerCase().includes(needle) ? 0 : 1);
  const list = items.filter(u => `${u.name} ${u.title} ${u.username}`.toLowerCase().includes(needle)).sort((a, b) => rank(a) - rank(b));
  const cur = Math.min(idx, Math.max(0, list.length - 1));
  const onKey = (e) => {
    if (e.key === 'Escape') onClose();
    else if (e.key === 'ArrowDown') { e.preventDefault(); setIdx(Math.min(cur + 1, list.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setIdx(Math.max(cur - 1, 0)); }
    else if (e.key === 'Enter' && list[cur]) onPick(list[cur].id);
  };
  return (
    <div className="x-pal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="x-pal">
        <input autoFocus placeholder="ডিপার্টমেন্টের নাম লিখুন… (যেমন: factory, sales, accounts)" value={q} onChange={e => { setQ(e.target.value); setIdx(0); }} onKeyDown={onKey} />
        <div className="x-pal-list">
          {list.length === 0 ? <div className="x-empty" style={{ margin: 10 }}>কিছু পাওয়া যায়নি</div> : list.map((u, i) => {
            const Icon = u.icon;
            return (
              <button key={u.id} type="button" className={`x-pal-item ${i === cur ? 'on' : ''}`} onMouseEnter={() => setIdx(i)} onClick={() => onPick(u.id)}>
                <span className="ic">{Icon ? <Icon size={16} /> : null}</span>
                <span style={{ minWidth: 0 }}>
                  <b style={{ display: 'block', fontSize: 13.5, color: 'var(--text-strong)' }}>{u.name}</b>
                  <span style={{ fontSize: 12, color: 'var(--muted)' }}>{u.title}</span>
                </span>
              </button>
            );
          })}
        </div>
        <div className="x-pal-foot"><span><kbd>↑</kbd> <kbd>↓</kbd> বাছুন</span><span><kbd>Enter</kbd> খুলুন</span><span><kbd>Esc</kbd> বন্ধ</span></div>
      </div>
    </div>
  );
}

// =========================================================================
// SMALL UI PRIMITIVES
// =========================================================================
export const Card = ({ children, style, className = '' }) => (
  <div className={`card ${className}`} style={style}>{children}</div>
);

export const SectionHead = ({ title, sub, right, icon: Icon }) => (
  <div className="x-sec-head">
    <div>
      <div className="card-title" style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        {Icon && <Icon size={17} color="#1D4ED8" />} {title}
      </div>
      {sub && <div className="card-sub">{sub}</div>}
    </div>
    {right}
  </div>
);

export const PageHead = (props) => {
  const ctx = useERP();
  return (
    <>
      <PageHeadInner {...props} />
      {ctx && ctx.underHead}
    </>
  );
};
const PageHeadInner = ({ icon: Icon, title, sub, right }) => (
  <div className="page-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      {Icon && <div className="page-icon"><Icon size={22} /></div>}
      <div>
        <h2 className="page-title">{title}</h2>
        {sub && <p className="page-sub">{sub}</p>}
      </div>
    </div>
    {right}
  </div>
);

const TONE = { blue: '#1D4ED8', green: '#15803D', amber: '#D97706', red: '#B91C1C', indigo: '#4338CA', purple: '#6D28D9', gray: '#64748B', teal: '#0F766E' };
// Tiny 7-day trend line for KPI cards
export const Spark = ({ data = [], color = '#2563EB', w = 84, h = 30 }) => {
  if (!data || data.length < 2) return null;
  const max = Math.max(...data), min = Math.min(...data);
  const span = max - min || 1;
  const pts = data.map((v, i) => [(i / (data.length - 1)) * w, h - 3 - ((v - min) / span) * (h - 8)]);
  const line = pts.map((p, i) => `${i ? 'L' : 'M'}${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
  const id = 'sp' + Math.random().toString(36).slice(2, 8);
  return (
    <svg width={w} height={h} viewBox={`0 0 ${w} ${h}`} className="x-spark" aria-hidden="true">
      <defs><linearGradient id={id} x1="0" x2="0" y1="0" y2="1"><stop offset="0%" stopColor={color} stopOpacity=".28" /><stop offset="100%" stopColor={color} stopOpacity="0" /></linearGradient></defs>
      <path d={`${line} L${w},${h} L0,${h} Z`} fill={`url(#${id})`} />
      <path d={line} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="x-spark-line" />
      <circle cx={pts[pts.length - 1][0]} cy={pts[pts.length - 1][1]} r="3" fill="#fff" stroke={color} strokeWidth="2" />
    </svg>
  );
};

export const Kpi = ({ label, value, sub, tone = 'blue', icon: Icon, onClick, hint, spark }) => (
  <div className={`x-kpi ${onClick ? 'click' : ''}`} style={{ '--k': TONE[tone] || tone }} onClick={onClick}
    role={onClick ? 'button' : undefined} tabIndex={onClick ? 0 : undefined} onKeyDown={onClick ? (e) => { if (e.key === 'Enter') onClick(); } : undefined}>
    <div className="x-kpi-top">
      <span className="x-kpi-ic">{Icon ? <Icon size={17} /> : <span className="x-kpi-dot" />}</span>
      {onClick && <span className="hint">{hint || 'বিস্তারিত'} <ChevronRight size={12} /></span>}
    </div>
    <div className="l">{label}</div>
    <div className="x-kpi-row">
      <div className="v" key={String(value)}>{value}</div>
      {spark && <Spark data={spark} color={TONE[tone] || tone} />}
    </div>
    {sub && <div className="s">{sub}</div>}
  </div>
);

export const Progress = ({ value, tone }) => {
  const v = Math.max(0, Math.min(100, num(value)));
  const t = tone || (v >= 80 ? 'green' : v >= 50 ? '' : v >= 25 ? 'amber' : 'red');
  return <div className={`x-progress ${t}`}><div style={{ width: `${v}%` }} /></div>;
};

// Drawn straight under <body>: inside an animated page section, position:fixed would follow the scroll
export const Modal = ({ title, sub, onClose, children, wide }) => createPortal(
  <div className="x-modal-bg" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
    <div className={`x-modal ${wide ? 'wide' : ''}`}>
      <div className="card-head">
        <div>
          <div className="card-title" style={{ fontSize: 16 }}>{title}</div>
          {sub && <div className="card-sub">{sub}</div>}
        </div>
        <button type="button" className="btn btn-ghost btn-sm" onClick={onClose}><X size={14} /></button>
      </div>
      {children}
    </div>
  </div>,
  document.body
);

// Shows the first few tabs; the rest go into a "আরও" menu so pages stay simple
export const MiniTabs = ({ tabs, value, onChange, max = 5 }) => {
  const [more, setMore] = useState(false);
  const overflow = tabs.length > max + 1;
  let shown = overflow ? tabs.slice(0, max) : tabs;
  const active = tabs.find(t => t.id === value);
  if (overflow && active && !shown.includes(active)) shown = [...shown, active];
  const rest = overflow ? tabs.filter(t => !shown.includes(t)) : [];
  const Btn = (t, extra = '') => {
    const Icon = t.icon;
    return (
      <button key={t.id} type="button" className={`${value === t.id ? 'on' : ''} ${extra}`} onClick={() => { onChange(t.id); setMore(false); }}>
        {Icon && <Icon size={15} />} {t.label}
        {t.count !== undefined && <span className="cnt">{t.count}</span>}
      </button>
    );
  };
  return (
    <div className="x-mini-tabs" style={overflow ? { overflow: 'visible' } : undefined}>
      {shown.map(t => Btn(t))}
      {rest.length > 0 && (
        <div className="x-more" style={{ marginLeft: 'auto' }}>
          <button type="button" className={more ? 'on' : ''} onClick={() => setMore(!more)}>আরও {rest.length}টি <ChevronDown size={14} /></button>
          {more && (
            <>
              <div className="x-drop-veil" onClick={() => setMore(false)} />
              <div className="x-more-menu" style={{ zIndex: 95 }}>{rest.map(t => Btn(t))}</div>
            </>
          )}
        </div>
      )}
    </div>
  );
};

export const Bars = ({ data, height = 150, valueFmt = fmtNum, color }) => {
  const max = Math.max(1, ...data.map(d => num(d.value)));
  return (
    <div className="bars" style={{ height, gap: data.length > 14 ? 3 : 10 }}>
      {data.map((d, i) => (
        <div key={d.label + i} className="bar-col" title={`${d.title || d.label}: ${valueFmt(d.value)}`}>
          {data.length <= 14 && <span className="bar-val">{d.value ? valueFmt(d.value) : ''}</span>}
          <div className="bar-track" style={{ maxWidth: data.length > 14 ? 'none' : 34 }}>
            <div className="bar-solid" style={{ height: `${(num(d.value) / max) * 100}%`, opacity: d.value ? 1 : 0.25, background: color }} />
          </div>
          <span className="bar-label" style={{ fontSize: data.length > 14 ? 9.5 : 10.5 }}>{d.label}</span>
        </div>
      ))}
    </div>
  );
};

export const HBars = ({ rows, valueFmt = fmtNum, onRowClick }) => {
  const max = Math.max(1, ...rows.map(r => num(r.value)));
  if (rows.length === 0) return <div className="x-empty">কোনো ডেটা নেই</div>;
  return rows.map((r, i) => (
    <div key={r.label + i} className="hbar-row" style={{ cursor: onRowClick ? 'pointer' : 'default' }} onClick={() => onRowClick && onRowClick(r)}>
      <div className="hbar-name" title={r.label}>{r.label}</div>
      <div className="hbar-track"><div className="hbar-fill" style={{ width: `${(num(r.value) / max) * 100}%`, background: r.color }} /></div>
      <div className="hbar-val">{valueFmt(r.value)}</div>
    </div>
  ));
};

const AV_COLORS = ['#1D4ED8', '#15803D', '#B45309', '#6D28D9', '#0F766E', '#B91C1C', '#4338CA', '#BE185D'];
export const Avatar = ({ name }) => {
  const s = String(name || '?');
  const c = AV_COLORS[s.split('').reduce((a, ch) => a + ch.charCodeAt(0), 0) % AV_COLORS.length];
  return <span className="x-avatar" style={{ background: c }}>{s.trim().slice(0, 1).toUpperCase()}</span>;
};

export const StatusBadge = ({ status }) => {
  const map = { Done: 'green', Completed: 'green', Pending: 'amber', 'In Progress': 'blue', Delayed: 'red', 'Need Approval': 'purple' };
  return <span className={`badge ${map[status] || 'gray'}`}>{status}</span>;
};

export const PrioBadge = ({ prio }) => {
  if (!prio) return null;
  const map = { Urgent: ['red', '🔴'], High: ['amber', '🟠'], Normal: ['green', '🟢'] };
  const [c, e] = map[prio] || ['gray', ''];
  return <span className={`badge ${c}`}>{e} {prio}</span>;
};

// =========================================================================
// CONFIG-BACKED EDITABLE LIST (categories, steps, platforms ... without code)
// =========================================================================
export function ListEditor({ configKey, defaults, title, onClose, withTime = false }) {
  const { getConfig, setConfig } = useERP();
  const list = getConfig(configKey, defaults);
  const [items, setItems] = useState(list.map(x => (typeof x === 'string' ? { name: x, time: '' } : x)));
  const [txt, setTxt] = useState('');
  const [tm, setTm] = useState('');
  const save = async () => {
    const out = withTime ? items.filter(i => i.name.trim()) : items.map(i => i.name).filter(n => n.trim());
    await setConfig(configKey, out);
    onClose();
  };
  const move = (i, d) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const n = [...items];
    [n[i], n[j]] = [n[j], n[i]];
    setItems(n);
  };
  return (
    <Modal title={title || 'লিস্ট এডিট করুন'} sub="নতুন যোগ, নাম পরিবর্তন, ক্রম পরিবর্তন বা মুছে ফেলুন — সেভ করলেই সব জায়গায় আপডেট হবে" onClose={onClose}>
      <div style={{ maxHeight: 420, overflowY: 'auto', marginBottom: 12 }}>
        {items.map((it, i) => (
          <div key={i} style={{ display: 'flex', gap: 6, marginBottom: 6, alignItems: 'center' }}>
            <span style={{ width: 24, fontWeight: 800, color: 'var(--muted)', fontSize: 12 }}>{i + 1}</span>
            <input className="input" value={it.name} onChange={e => setItems(items.map((x, k) => (k === i ? { ...x, name: e.target.value } : x)))} />
            {withTime && <input className="input" type="time" style={{ width: 120 }} value={it.time || ''} onChange={e => setItems(items.map((x, k) => (k === i ? { ...x, time: e.target.value } : x)))} />}
            <button type="button" className="x-icon-btn" onClick={() => move(i, -1)}><ChevronUp size={14} /></button>
            <button type="button" className="x-icon-btn" onClick={() => move(i, 1)}><ChevronDown size={14} /></button>
            <button type="button" className="x-icon-btn red" onClick={() => setItems(items.filter((_, k) => k !== i))}><Trash2 size={14} /></button>
          </div>
        ))}
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <input className="input" placeholder="নতুন আইটেম লিখুন..." value={txt} onChange={e => setTxt(e.target.value)}
          onKeyDown={e => { if (e.key === 'Enter' && txt.trim()) { e.preventDefault(); setItems([...items, { name: txt.trim(), time: tm }]); setTxt(''); setTm(''); } }} />
        {withTime && <input className="input" type="time" style={{ width: 120 }} value={tm} onChange={e => setTm(e.target.value)} />}
        <button type="button" className="btn btn-dark btn-sm" onClick={() => { if (txt.trim()) { setItems([...items, { name: txt.trim(), time: tm }]); setTxt(''); setTm(''); } }}><Plus size={14} /> যোগ</button>
      </div>
      <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
        <button type="button" className="btn btn-ghost" onClick={onClose}>বাতিল</button>
        <button type="button" className="btn btn-primary" onClick={save}><Check size={15} /> সেভ করুন</button>
      </div>
    </Modal>
  );
}

export const useList = (key, defaults) => {
  const { getConfig } = useERP();
  return getConfig(key, defaults);
};

// =========================================================================
// GENERIC RECORD MANAGER — add / edit / delete / search / CSV for any table
// fields: [{ key, label, type: text|number|money|date|time|select|textarea, options, optionsKey, required, default, hideInTable, width }]
// =========================================================================
const fieldOptions = (f, getConfig) => (f.optionsKey ? getConfig(f.optionsKey, f.options || []) : f.options || []);

export function RecordForm({ fields, initial, onSubmit, onCancel, submitLabel = 'সেভ করুন', confirmText }) {
  const { getConfig, setConfig } = useERP();
  const [form, setForm] = useState(initial);
  return (
    <form className="x-form" onSubmit={(e) => { e.preventDefault(); if (confirmText && !window.confirm(confirmText)) return; onSubmit(form); }}>
      {fields.filter(f => !f.computed && !f.noInput).map(f => {
        const v = form[f.key] ?? '';
        const set = (val) => setForm({ ...form, [f.key]: val });
        let input;
        if (f.type === 'select') {
          const opts = fieldOptions(f, getConfig);
          input = (
            <select className="input" value={v} required={f.required} onChange={async e => {
              if (e.target.value !== '__new__') { set(e.target.value); return; }
              const nv = (window.prompt(`নতুন "${f.label}" লিখুন:`) || '').trim();
              if (!nv) return;
              if (!opts.includes(nv)) await setConfig(f.optionsKey, [...opts, nv]);
              set(nv);
            }}>
              {(!f.required || !v) && <option value="">— নির্বাচন —</option>}
              {[...new Set([...opts, ...(v && !opts.includes(v) ? [v] : [])])].map(o => <option key={o} value={o}>{o}</option>)}
              {f.optionsKey && <option value="__new__">➕ নতুন যোগ করুন…</option>}
            </select>
          );
        } else if (f.type === 'textarea') {
          input = <textarea className="input" rows={2} value={v} required={f.required} onChange={e => set(e.target.value)} placeholder={f.placeholder} />;
        } else {
          const t = f.type === 'money' ? 'number' : (f.type || 'text');
          input = <input className="input" type={t} step={t === 'number' ? 'any' : undefined} value={v} required={f.required} onChange={e => set(e.target.value)} placeholder={f.placeholder} />;
        }
        return (
          <label key={f.key} className={`field ${f.type === 'textarea' || f.wide ? 'wide' : ''}`}>
            <span>{f.label}{f.required ? ' *' : ''}</span>{input}
          </label>
        );
      })}
      <div style={{ display: 'flex', gap: 8 }}>
        <button type="submit" className="btn btn-primary"><Check size={15} /> {submitLabel}</button>
        {onCancel && <button type="button" className="btn btn-ghost" onClick={onCancel}>বাতিল</button>}
      </div>
    </form>
  );
}

export function RecordManager({
  col, fields, title, sub, icon, dateKey = 'date', dateMode = 'day', filterFn, defaults = {},
  sortFn, rowActions, emptyText, csvName, canEdit = true, addLabel = 'নতুন এন্ট্রি', startOpen = false, compact = false,
  extraFilter, locked = false
}) {
  const { getRecords, addRecord, updateRecord, deleteRecord, workDate, notify, getConfig, currentUser } = useERP();
  const isBoss = !!(currentUser && currentUser.isBoss);
  const canFix = !locked || isBoss;
  const [open, setOpen] = useState(startOpen);
  const [editing, setEditing] = useState(null);
  const [q, setQ] = useState('');
  const [scope, setScope] = useState(dateMode);

  let rows = getRecords(col);
  if (filterFn) rows = rows.filter(filterFn);
  if (dateKey && scope === 'day') rows = rows.filter(r => r[dateKey] === workDate);
  if (dateKey && scope === 'month') rows = rows.filter(r => String(r[dateKey] || '').slice(0, 7) === workDate.slice(0, 7));
  if (q.trim()) {
    const s = q.toLowerCase();
    rows = rows.filter(r => fields.some(f => String(r[f.key] ?? '').toLowerCase().includes(s)));
  }
  rows = [...rows].sort(sortFn || ((a, b) => String(b[dateKey] || '').localeCompare(String(a[dateKey] || '')) || b._id - a._id));

  const tableFields = fields.filter(f => !f.hideInTable);
  const sumFields = tableFields.filter(f => f.type === 'number' || f.type === 'money');
  const initial = () => {
    const o = {};
    fields.forEach(f => {
      if (f.computed) return;
      if (f.default !== undefined) o[f.key] = typeof f.default === 'function' ? f.default() : f.default;
      else if (f.type === 'date') o[f.key] = workDate;
      else if (f.type === 'time' && f.nowDefault) o[f.key] = nowHM();
      else if (f.type === 'select' && f.required) o[f.key] = fieldOptions(f, getConfig)[0] || '';
      else o[f.key] = '';
    });
    return { ...o, ...defaults };
  };
  const display = (f, r) => {
    const v = f.computed ? f.computed(r) : r[f.key];
    if (f.render) return f.render(v, r);
    if ((f.type === 'money' || f.type === 'number') && (v === '' || v === undefined || v === null)) return '—';
    if (f.type === 'money') return money(v);
    if (f.type === 'number') return fmtNum(v);
    return v === '' || v === undefined || v === null ? '—' : String(v);
  };

  const exportCsv = () => downloadCsv(
    `${csvName || col}-${scope === 'all' ? 'all' : scope === 'month' ? workDate.slice(0, 7) : workDate}.csv`,
    tableFields.map(f => f.label),
    rows.map(r => tableFields.map(f => (f.computed ? f.computed(r) : r[f.key])))
  );

  return (
    <Card>
      <SectionHead
        title={title} sub={sub || `${rows.length} টি রেকর্ড • ${scope === 'day' ? workDate : scope === 'month' ? `${workDate.slice(0, 7)} মাস` : 'সব সময়'}`}
        icon={icon}
        right={
          <div className="toolbar">
            {!compact && (
              <div className="search-box">
                <Search size={15} />
                <input className="input" placeholder="সার্চ..." value={q} onChange={e => setQ(e.target.value)} />
              </div>
            )}
            {dateKey && (
              <select className="input" style={{ width: 120 }} value={scope} onChange={e => setScope(e.target.value)}>
                <option value="day">এই দিন</option>
                <option value="month">এই মাস</option>
                <option value="all">সব</option>
              </select>
            )}
            {extraFilter}
            <button type="button" className="btn btn-ghost btn-sm" onClick={exportCsv}><Download size={14} /> CSV</button>
            {canEdit && <button type="button" className="btn btn-primary btn-sm" onClick={() => { setOpen(!open); setEditing(null); }}><Plus size={14} /> {addLabel}</button>}
          </div>
        }
      />
      {open && !editing && locked && <div className="x-lock-note"><Lock size={13} /> সাবধানে লিখুন — সেভ করার পর এই এন্ট্রি আর এডিট বা ডিলিট করা যাবে না</div>}
      {open && !editing && (
        <RecordForm fields={fields} initial={initial()} onCancel={() => setOpen(false)} confirmText={locked ? 'এন্ট্রিটা সেভ করবেন? সেভ করার পর আর বদলানো যাবে না।' : null}
          onSubmit={async (data) => {
            const ok = await addRecord(col, data);
            if (ok) { notify('সেভ হয়েছে ✓', 'ok'); setOpen(false); }
          }} />
      )}
      {editing && (
        <RecordForm key={editing._id} fields={fields} initial={editing} submitLabel="আপডেট করুন" onCancel={() => setEditing(null)}
          onSubmit={async (data) => {
            const clean = {};
            Object.keys(data).forEach(k => { if (!k.startsWith('_')) clean[k] = data[k]; });
            const ok = await updateRecord(editing._id, clean);
            if (ok) { notify('আপডেট হয়েছে ✓', 'ok'); setEditing(null); }
          }} />
      )}
      <div className="table-wrap" style={{ maxHeight: compact ? 340 : 520, overflowY: 'auto' }}>
        <table className="erp-table">
          <thead>
            <tr>
              <th style={{ width: 44 }}>#</th>
              {tableFields.map(f => <th key={f.key} className={f.type === 'number' || f.type === 'money' ? 'num' : ''}>{f.label}</th>)}
              {(canEdit || rowActions) && <th className="ta-right">{locked && !isBoss ? 'স্ট্যাটাস' : 'অ্যাকশন'}</th>}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr><td colSpan={tableFields.length + 2} className="empty">{emptyText || 'কোনো রেকর্ড নেই। "নতুন এন্ট্রি" বাটনে ক্লিক করে যোগ করুন।'}</td></tr>
            ) : rows.map((r, i) => (
              <tr key={r._id}>
                <td style={{ color: 'var(--muted)', fontWeight: 700 }}>{i + 1}</td>
                {tableFields.map(f => (
                  <td key={f.key} className={f.type === 'number' || f.type === 'money' ? 'num' : ''}
                    style={{ fontWeight: f.strong ? 700 : undefined, color: f.strong ? 'var(--text-strong)' : undefined }}>
                    {display(f, r)}
                  </td>
                ))}
                {(canEdit || rowActions) && (
                  <td className="ta-right" style={{ whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      {rowActions && rowActions(r)}
                      {canEdit && !locked && <button type="button" className="x-icon-btn blue" title="এডিট" onClick={() => { setEditing(r); setOpen(false); }}><Pencil size={14} /></button>}
                      {canEdit && canFix && <button type="button" className="x-icon-btn red" title={locked ? 'ভুল এন্ট্রি মুছুন (শুধু Boss)' : 'ডিলিট'} onClick={() => deleteRecord(r._id)}><Trash2 size={14} /></button>}
                      {locked && !isBoss && <span className="x-lock" title="সেভ হওয়া এন্ট্রি আর বদলানো যায় না"><Lock size={12} /> লক</span>}
                    </div>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
          {rows.length > 0 && sumFields.length > 0 && (
            <tfoot>
              <tr>
                <td />
                {tableFields.map((f, i) => (
                  <td key={f.key} className={f.type === 'number' || f.type === 'money' ? 'num' : ''}>
                    {f.type === 'money' ? money(rows.reduce((a, r) => a + num(f.computed ? f.computed(r) : r[f.key]), 0))
                      : f.type === 'number' ? fmtNum(rows.reduce((a, r) => a + num(f.computed ? f.computed(r) : r[f.key]), 0))
                        : i === 0 ? 'মোট' : ''}
                  </td>
                ))}
                {(canEdit || rowActions) && <td />}
              </tr>
            </tfoot>
          )}
        </table>
      </div>
    </Card>
  );
}

// =========================================================================
// DAILY FOLLOW-UP CHECKLIST — editable steps + "Follow-up" button per step
// =========================================================================
export function FollowUpChecklist({ scope, listKey, defaults, title, sub, withTime = false, canEditSteps = true }) {
  const { getConfig, getRecords, addRecord, deleteRecord, workDate, currentUser } = useERP();
  const [editList, setEditList] = useState(false);
  const [noteFor, setNoteFor] = useState(null);
  const [noteText, setNoteText] = useState('');
  const [showLog, setShowLog] = useState(null);
  const raw = getConfig(listKey, defaults);
  const steps = raw.map(x => (typeof x === 'string' ? { name: x, time: '' } : x));
  const logs = getRecords('followup').filter(r => r.scope === scope && r.date === workDate);
  const logsOf = (name) => logs.filter(l => l.step === name).sort((a, b) => String(a.at).localeCompare(String(b.at)));
  const doneCount = steps.filter(s => logsOf(s.name).length > 0).length;
  const p = pct(doneCount, steps.length);
  const nowM = nowHM();

  const doFollow = async (stepName, note = '', status = 'done') => {
    await addRecord('followup', { scope, step: stepName, date: workDate, at: nowHM(), by: currentUser.name, note, status });
  };

  return (
    <Card>
      <SectionHead
        icon={ListChecks}
        title={title || 'দৈনিক ফলো-আপ চেকলিস্ট'}
        sub={sub || `${workDate} • ${doneCount}/${steps.length} ধাপ ফলো-আপ হয়েছে`}
        right={
          <div className="toolbar">
            <span className={`badge ${p >= 80 ? 'green' : p >= 40 ? 'amber' : 'red'}`} style={{ fontSize: 13, padding: '5px 12px' }}>{p}% সম্পন্ন</span>
            {canEditSteps && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditList(true)}><Settings size={14} /> ধাপ এডিট</button>}
          </div>
        }
      />
      <Progress value={p} />
      <div style={{ height: 14 }} />
      {steps.map((s, i) => {
        const l = logsOf(s.name);
        const done = l.length > 0;
        const last = l[l.length - 1];
        const overdue = !done && s.time && s.time < nowM && workDate === localDateStr();
        return (
          <div key={s.name + i} className={`x-step ${done ? 'done' : ''}`} style={overdue ? { borderColor: '#F5C2C2', background: '#FFF8F8' } : undefined}>
            <span className="no">{done ? <Check size={14} /> : i + 1}</span>
            <div style={{ minWidth: 0 }}>
              <div className="t">{s.name}</div>
              <div className="m">
                {s.time && <span style={{ marginRight: 8, color: overdue ? 'var(--red)' : undefined, fontWeight: overdue ? 700 : 500 }}><Clock size={11} style={{ verticalAlign: -1 }} /> {s.time}{overdue ? ' — সময় পার হয়েছে' : ''}</span>}
                {done ? `শেষ ফলো-আপ: ${last.at} • ${last.by}${last.note ? ` — ${last.note}` : ''}${l.length > 1 ? ` • মোট ${l.length} বার` : ''}` : (!s.time ? 'এখনও ফলো-আপ হয়নি' : '')}
              </div>
              {noteFor === s.name && (
                <div style={{ display: 'flex', gap: 6, marginTop: 8 }}>
                  <input className="input" autoFocus placeholder="ফলো-আপ নোট (কী করা হলো / পরবর্তী অ্যাকশন)..." value={noteText} onChange={e => setNoteText(e.target.value)}
                    onKeyDown={async e => { if (e.key === 'Enter') { e.preventDefault(); await doFollow(s.name, noteText.trim()); setNoteFor(null); setNoteText(''); } }} />
                  <button type="button" className="btn btn-primary btn-sm" onClick={async () => { await doFollow(s.name, noteText.trim()); setNoteFor(null); setNoteText(''); }}>সেভ</button>
                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setNoteFor(null)}><X size={13} /></button>
                </div>
              )}
            </div>
            <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
              {l.length > 0 && <button type="button" className="x-icon-btn" title="লগ দেখুন" onClick={() => setShowLog(s.name)}><MessageSquare size={14} /> <span style={{ fontSize: 11, fontWeight: 800, marginLeft: 3 }}>{l.length}</span></button>}
              <button type="button" className={`btn btn-sm ${done ? 'btn-done on' : 'btn-done'}`} onClick={() => doFollow(s.name)}>✓ ফলো-আপ</button>
              <button type="button" className="x-icon-btn blue" title="নোট সহ ফলো-আপ" onClick={() => { setNoteFor(s.name); setNoteText(''); }}><Pencil size={14} /></button>
            </div>
          </div>
        );
      })}
      {editList && <ListEditor configKey={listKey} defaults={defaults} withTime={withTime} title="ফলো-আপ ধাপগুলো এডিট করুন" onClose={() => setEditList(false)} />}
      {showLog && (
        <Modal title={`ফলো-আপ লগ — ${showLog}`} sub={workDate} onClose={() => setShowLog(null)}>
          {logsOf(showLog).map(l => (
            <div key={l._id} className="x-list-row">
              <div><b style={{ fontFamily: 'var(--font-num)' }}>{l.at}</b> • {l.by}<div style={{ color: 'var(--muted)', fontSize: 12.5 }}>{l.note || 'নোট নেই'}</div></div>
              <button type="button" className="x-icon-btn red" onClick={() => deleteRecord(l._id)}><Trash2 size={13} /></button>
            </div>
          ))}
        </Modal>
      )}
    </Card>
  );
}

// =========================================================================
// TASK ASSIGNMENT (Boss / GM / Head of Operation / Creative ...)
// =========================================================================
export function AssignTaskForm({ compact = false, defaultDept, onDone }) {
  const { USERS, assignTask, currentUser, workDate, notify } = useERP();
  const depts = USERS.filter(u => u.id !== 'dashboard' && u.id !== 'orders' && u.id !== currentUser.id);
  const [dept, setDept] = useState(defaultDept || depts[0]?.id);
  const [person, setPerson] = useState('');
  const [prio, setPrio] = useState('High');
  const [due, setDue] = useState(workDate);
  const [text, setText] = useState('');
  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        if (!text.trim()) return;
        const ok = await assignTask({ dept, person: person.trim(), prio, due, text: text.trim() });
        if (ok) {
          setText(''); setPerson('');
          notify(`কাজ পাঠানো হয়েছে — ${USERS.find(u => u.id === dept)?.name} এ নোটিফিকেশন গেছে ✓`, 'ok');
          onDone && onDone();
        }
      }}
      style={{ display: 'grid', gridTemplateColumns: compact ? '1fr' : 'repeat(auto-fit, minmax(170px, 1fr))', gap: 10, alignItems: 'end' }}
    >
      <label className="field"><span>কোন ডিপার্টমেন্টে</span>
        <select className="input" value={dept} onChange={e => setDept(e.target.value)}>
          {depts.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      </label>
      <label className="field"><span>নির্দিষ্ট ব্যক্তি (ঐচ্ছিক)</span>
        <input className="input" placeholder="যেমন: রবি" value={person} onChange={e => setPerson(e.target.value)} />
      </label>
      <label className="field"><span>প্রায়োরিটি</span>
        <select className="input" value={prio} onChange={e => setPrio(e.target.value)}>
          <option value="Urgent">🔴 Urgent</option><option value="High">🟠 High</option><option value="Normal">🟢 Normal</option>
        </select>
      </label>
      <label className="field"><span>ডেডলাইন</span>
        <input className="input" type="date" value={due} onChange={e => setDue(e.target.value)} />
      </label>
      <label className="field" style={{ gridColumn: '1 / -1' }}><span>কাজের নির্দেশনা *</span>
        <textarea className="input" rows={2} required placeholder="কী করতে হবে বিস্তারিত লিখুন..." value={text} onChange={e => setText(e.target.value)} />
      </label>
      <button type="submit" className="btn btn-primary" style={{ gridColumn: compact ? undefined : '1 / -1', justifySelf: 'start' }}><Send size={15} /> কাজ পাঠান ও নোটিফাই করুন</button>
    </form>
  );
}

export function AssignTaskButton({ label = 'কাজ দিন', defaultDept }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className="btn btn-primary btn-sm" onClick={() => setOpen(true)}><Send size={14} /> {label}</button>
      {open && (
        <Modal title="নতুন কাজ অ্যাসাইন করুন" sub="যে ডিপার্টমেন্টে পাঠাবেন, তাদের প্যানেলে সাথে সাথে নোটিফিকেশন যাবে" onClose={() => setOpen(false)}>
          <AssignTaskForm defaultDept={defaultDept} onDone={() => setOpen(false)} />
        </Modal>
      )}
    </>
  );
}

// Notes / follow-ups attached to a task
export function TaskNotes({ task, onClose }) {
  const { getRecords, addRecord, deleteRecord, currentUser, toggleTaskStatus, USERS } = useERP();
  const [txt, setTxt] = useState('');
  const notes = getRecords('task_note').filter(n => n.taskId === task.id).sort((a, b) => a._id - b._id);
  const p = parseTask(task);
  return (
    <Modal title="কাজের ফলো-আপ ও আপডেট" sub={`${USERS.find(u => u.id === task.role)?.name || task.role} • ${p.date}${p.due ? ` • ডেডলাইন ${p.due}` : ''}`} onClose={onClose}>
      <div style={{ padding: 14, background: 'var(--surface-2)', borderRadius: 12, marginBottom: 14 }}>
        <div style={{ display: 'flex', gap: 6, marginBottom: 6, flexWrap: 'wrap' }}>
          <PrioBadge prio={p.prio} /> <StatusBadge status={task.status} />
          {p.from && <span className="badge indigo">প্রেরক: {USERS.find(u => u.id === p.from)?.name || p.from}</span>}
          {p.to && <span className="badge gray">দায়িত্বে: {p.to}</span>}
        </div>
        <div style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{p.text}</div>
      </div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
        {['Pending', 'In Progress', 'Done', 'Delayed'].map(s => (
          <button key={s} type="button" className={`btn btn-sm ${task.status === s ? 'btn-dark' : 'btn-ghost'}`} onClick={() => toggleTaskStatus(task, s)}>{s}</button>
        ))}
      </div>
      <div style={{ maxHeight: 260, overflowY: 'auto', marginBottom: 10 }}>
        {notes.length === 0 ? <div className="x-empty">এখনও কোনো ফলো-আপ নেই</div> : notes.map(n => (
          <div key={n._id} className="x-list-row">
            <div><b>{n.by}</b> <span style={{ color: 'var(--muted)', fontSize: 12 }}>• {n.date} {n.at}</span><div>{n.note}</div></div>
            {(n.by === currentUser.name || currentUser.isBoss) && <button type="button" className="x-icon-btn red" onClick={() => deleteRecord(n._id)}><Trash2 size={13} /></button>}
          </div>
        ))}
      </div>
      <form style={{ display: 'flex', gap: 6 }} onSubmit={async e => {
        e.preventDefault();
        if (!txt.trim()) return;
        await addRecord('task_note', { taskId: task.id, note: txt.trim(), by: currentUser.name, byId: currentUser.id, date: localDateStr(), at: nowHM() });
        setTxt('');
      }}>
        <input className="input" placeholder="ফলো-আপ / আপডেট লিখুন..." value={txt} onChange={e => setTxt(e.target.value)} />
        <button type="submit" className="btn btn-primary btn-sm"><Send size={13} /> পাঠান</button>
      </form>
    </Modal>
  );
}

// Monitor of tasks across departments with follow-up
export function TaskMonitor({ title = 'সকল ডিপার্টমেন্টের কাজ — মনিটর ও ফলো-আপ', onlyAssigned = false, onlyRole, sentBy, limitDate = true, showAssign = true }) {
  const { tasks, USERS, workDate, getRecords, toggleTaskStatus, deleteTask, currentUser, seenMap = {} } = useERP();
  const [dept, setDept] = useState('ALL');
  const [st, setSt] = useState('OPEN');
  const [q, setQ] = useState('');
  const [scope, setScope] = useState(limitDate ? 'day' : 'all');
  const [openTask, setOpenTask] = useState(null);
  const noteCount = getRecords('task_note').reduce((acc, n) => { acc[n.taskId] = (acc[n.taskId] || 0) + 1; return acc; }, {});
  const today = localDateStr();

  let rows = tasks.map(parseTask).filter(t => t.role !== 'orders');
  if (onlyRole) rows = rows.filter(t => t.role === onlyRole);
  if (onlyAssigned) rows = rows.filter(t => t.from);
  if (sentBy) rows = rows.filter(t => t.from === sentBy);
  if (scope === 'day') rows = rows.filter(t => t.date === workDate || (!isDoneStatus(t.status) && t.from && t.date <= workDate));
  if (scope === 'month') rows = rows.filter(t => t.date.slice(0, 7) === workDate.slice(0, 7));
  if (dept !== 'ALL') rows = rows.filter(t => t.role === dept);
  if (st === 'OPEN') rows = rows.filter(t => !isDoneStatus(t.status));
  else if (st === 'DONE') rows = rows.filter(t => isDoneStatus(t.status));
  else if (st === 'OVERDUE') rows = rows.filter(t => !isDoneStatus(t.status) && t.due && t.due < today);
  if (q.trim()) rows = rows.filter(t => t.text.toLowerCase().includes(q.toLowerCase()) || (t.to || '').toLowerCase().includes(q.toLowerCase()));
  const prioRank = { Urgent: 0, High: 1, Normal: 2, '': 3 };
  rows.sort((a, b) => (isDoneStatus(a.status) - isDoneStatus(b.status)) || (prioRank[a.prio] - prioRank[b.prio]) || b.id - a.id);

  const depts = USERS.filter(u => u.id !== 'dashboard' && u.id !== 'orders');
  return (
    <Card>
      <SectionHead title={title} sub={`${rows.length} টি কাজ`} icon={Flag}
        right={
          <div className="toolbar">
            <div className="search-box"><Search size={15} /><input className="input" placeholder="সার্চ..." value={q} onChange={e => setQ(e.target.value)} /></div>
            {!onlyRole && (
              <select className="input" style={{ width: 170 }} value={dept} onChange={e => setDept(e.target.value)}>
                <option value="ALL">সব ডিপার্টমেন্ট</option>
                {depts.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
              </select>
            )}
            <select className="input" style={{ width: 130 }} value={st} onChange={e => setSt(e.target.value)}>
              <option value="OPEN">চলমান / বাকি</option><option value="OVERDUE">ডেডলাইন পার</option><option value="DONE">সম্পন্ন</option><option value="ALL">সব</option>
            </select>
            <select className="input" style={{ width: 110 }} value={scope} onChange={e => setScope(e.target.value)}>
              <option value="day">এই দিন</option><option value="month">এই মাস</option><option value="all">সব</option>
            </select>
            {showAssign && <AssignTaskButton />}
          </div>
        }
      />
      <div className="table-wrap" style={{ maxHeight: 520, overflowY: 'auto' }}>
        <table className="erp-table">
          <thead><tr><th>#</th>{!onlyRole && <th>ডিপার্টমেন্ট</th>}<th>কাজ</th><th>প্রেরক</th><th>ডেডলাইন</th><th>স্ট্যাটাস</th><th className="ta-right">ফলো-আপ</th></tr></thead>
          <tbody>
            {rows.length === 0 ? <tr><td colSpan={7} className="empty">কোনো কাজ পাওয়া যায়নি</td></tr> : rows.map((t, i) => {
              const overdue = !isDoneStatus(t.status) && t.due && t.due < today;
              return (
                <tr key={t.id} className={isDoneStatus(t.status) ? 'row-done' : ''}>
                  <td style={{ color: 'var(--muted)', fontWeight: 700 }}>{i + 1}</td>
                  {!onlyRole && <td><span className="badge blue">{USERS.find(u => u.id === t.role)?.name || t.role}</span></td>}
                  <td style={{ maxWidth: 380 }}>
                    <div className="task-text">{t.text}</div>
                    <div style={{ display: 'flex', gap: 6, marginTop: 4, flexWrap: 'wrap' }}>
                      <PrioBadge prio={t.prio} />{t.to && <span className="badge gray">👤 {t.to}</span>}
                      <span style={{ fontSize: 11.5, color: 'var(--muted)' }}>{t.date} • {t.time}</span>
                    </div>
                  </td>
                  <td style={{ fontSize: 12.5 }}>
                    {t.from ? (USERS.find(u => u.id === t.from)?.name || t.from) : <span style={{ color: 'var(--muted)' }}>নিজস্ব</span>}
                    {t.from && (() => {
                      const at = seenMap[t.id] && seenMap[t.id][t.role];
                      return at
                        ? <div className="x-seen yes" title={new Date(at).toLocaleString('en-GB')}>✓✓ দেখেছে {new Date(at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                        : <div className="x-seen no">✓ এখনও দেখেনি</div>;
                    })()}
                  </td>
                  <td style={{ fontSize: 12.5, color: overdue ? 'var(--red)' : 'var(--muted)', fontWeight: overdue ? 800 : 600 }}>{t.due || '—'}{overdue ? ' ⚠' : ''}</td>
                  <td>
                    <select className="input" style={{ padding: '5px 8px', fontSize: 12, fontWeight: 600, width: 128 }} value={t.status} onChange={e => toggleTaskStatus(t, e.target.value)}>
                      {[...new Set(['Pending', 'In Progress', 'Done', 'Delayed', 'Need Approval', t.status])].map(s => <option key={s} value={s}>{s}</option>)}
                    </select>
                  </td>
                  <td className="ta-right" style={{ whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'inline-flex', gap: 6 }}>
                      <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenTask(t)}><MessageSquare size={13} /> ফলো-আপ {noteCount[t.id] ? `(${noteCount[t.id]})` : ''}</button>
                      {(currentUser.isBoss || t.from === currentUser.id) && <button type="button" className="x-icon-btn red" onClick={() => deleteTask(t.id)}><Trash2 size={13} /></button>}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {openTask && <TaskNotes task={tasks.find(x => x.id === openTask.id) || openTask} onClose={() => setOpenTask(null)} />}
    </Card>
  );
}

// Inbox of tasks sent TO the current department by someone else
export function AssignedInbox({ role }) {
  const { tasks, USERS, toggleTaskStatus } = useERP();
  const [openTask, setOpenTask] = useState(null);
  const list = tasks.map(parseTask).filter(t => t.role === role && t.from && !isDoneStatus(t.status))
    .sort((a, b) => b.id - a.id);
  if (list.length === 0) return null;
  return (
    <>
      <Card className="x-inbox" style={{ marginBottom: 20 }}>
        <div className="x-inbox-head">
          <span className="x-inbox-ic">📌</span>
          <div>
            <div className="card-title">ম্যানেজমেন্ট থেকে আসা কাজ <span className="x-count">{list.length}</span></div>
            <div className="card-sub">কাজ শুরু করলে "চলছে", শেষ হলে "✓ সম্পন্ন" চাপুন — প্রেরক সাথে সাথে জানতে পারবেন</div>
          </div>
        </div>
        {list.slice(0, 8).map(t => (
          <div key={t.id} className="x-list-row">
            <div style={{ minWidth: 0 }}>
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 3 }}>
                <PrioBadge prio={t.prio} />
                <span className="badge indigo">{USERS.find(u => u.id === t.from)?.name || t.from}</span>
                {t.to && <span className="badge gray">👤 {t.to}</span>}
                {t.due && <span className="badge gray">⏰ {t.due}</span>}
              </div>
              <div className="task-text">{t.text}</div>
            </div>
            <div style={{ display: 'flex', gap: 6, flexShrink: 0 }}>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setOpenTask(t)}><MessageSquare size={13} /> আপডেট</button>
              {t.status !== 'In Progress' && <button type="button" className="btn btn-pending btn-sm" onClick={() => toggleTaskStatus(t, 'In Progress')}>চলছে</button>}
              <button type="button" className="btn btn-done btn-sm" onClick={() => toggleTaskStatus(t, 'Done')}>✓ সম্পন্ন</button>
            </div>
          </div>
        ))}
      </Card>
      {openTask && <TaskNotes task={tasks.find(x => x.id === openTask.id) || openTask} onClose={() => setOpenTask(null)} />}
    </>
  );
}

// Department own task list (simple add + table)
export function DeptTaskList({ role, title = 'দৈনিক কাজের তালিকা' }) {
  const { insertTask, notify } = useERP();
  const [txt, setTxt] = useState('');
  return (
    <div>
      <Card style={{ marginBottom: 0, borderBottomLeftRadius: 0, borderBottomRightRadius: 0 }}>
        <form className="form-row" onSubmit={async e => {
          e.preventDefault();
          if (!txt.trim()) return;
          const ok = await insertTask(role, txt.trim(), 'Pending');
          if (ok) { setTxt(''); notify('কাজ যুক্ত হয়েছে ✓', 'ok'); }
        }}>
          <input className="input grow" placeholder={`${title} — নতুন কাজ লিখুন...`} value={txt} onChange={e => setTxt(e.target.value)} />
          <button type="submit" className="btn btn-primary"><Plus size={15} /> যোগ করুন</button>
        </form>
      </Card>
      <TaskMonitor title={title} onlyRole={role} showAssign={false} />
    </div>
  );
}

// Notices (Admin publishes, everyone sees)
export function NoticeBoard() {
  const { getRecords, workDate } = useERP();
  const list = getRecords('notice').filter(n => (!n.until || n.until >= workDate) && (!n.date || n.date <= workDate))
    .sort((a, b) => b._id - a._id).slice(0, 3);
  if (list.length === 0) return null;
  return list.map(n => (
    <div key={n._id} className="x-notice">
      <span>📢</span>
      <div><b>{n.title}</b>{n.body ? <span style={{ color: 'var(--muted)' }}> — {n.body}</span> : null}</div>
    </div>
  ));
}

export const useSelectedMonthDates = () => {
  const { workDate } = useERP();
  return useMemo(() => {
    const [y, m] = workDate.split('-').map(Number);
    const days = new Date(y, m, 0).getDate();
    return Array.from({ length: days }, (_, i) => `${workDate.slice(0, 7)}-${String(i + 1).padStart(2, '0')}`);
  }, [workDate]);
};
