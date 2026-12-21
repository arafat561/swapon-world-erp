import React, { useState, useEffect, useMemo, useRef } from 'react';
import { createClient } from '@supabase/supabase-js';
import { Bell, Send } from 'lucide-react';
import { ERPContext, EXTRA_CSS, THEME_CSS, SafeArea, Modal, CommandPalette, DeptGuide, parseTask, AssignTaskButton, AssignedInbox, NoticeBoard } from './erp/core.jsx';
import Executive from './erp/Executive.jsx';
import { GeneralManager, HeadOfOperation, AdminExtras } from './erp/Management.jsx';
import { DigitalMarketing, CallCenterCoordinator, CallCenterLeader, ReceptionDesk, LIVE_CSS } from './erp/Frontline.jsx';
import { FactoryManager, FabricStock } from './erp/Production.jsx';
import SeniorAccounts from './erp/Accounts.jsx';
import { TodayScore, GAME_CSS, GAME_DEPTS } from './erp/Gamify.jsx';
import { FACTORY2_CSS } from './erp/Factory2.jsx';
import { WarehouseDesk, STOCK_CSS } from './erp/Stock.jsx';
import { WarehouseReport, REPORT_CSS, REPORT_VIEWS } from './erp/WarehouseReport.jsx';

// Departments allowed to send tasks to other departments
const ASSIGNER_IDS = ['dashboard', 'manager', 'head_sales', 'creative_it', 'admin', 'cc_coordinator'];
import {
  LayoutDashboard, Palette, Megaphone, TrendingUp,
  Headphones, UserCheck, BellRing, Factory,
  Clock, Plus, LogOut, ShieldCheck, Lock, User, Trash2,
  RefreshCw, Search, Eye, EyeOff, AlertCircle,
  Calculator, Layers, Warehouse, Video, PenTool, CheckCircle2, Activity,
  Calendar as CalendarIcon, ChevronLeft, ChevronRight, BarChart3,
  ClipboardList, Package, AlertTriangle, Crown, Check, X, Users, Save,
  ShoppingCart, Truck, Camera, ArrowRight, Film, MapPin, FileText,
  ExternalLink, HardDrive, FileCode, Image as ImageIcon, Zap,
  Copy, Pencil, RotateCcw, CheckCheck, Hourglass, FileCheck
} from 'lucide-react';

// =========================================================================
// SUPABASE CLOUD DATABASE CONNECTION (UNCHANGED)
// =========================================================================
const SUPABASE_URL = 'https://ndaxzdzkotubloaehpqe.supabase.co';
const SUPABASE_KEY = 'sb_publishable_SyY1YxpTqsdD0-azaXRQiw_yJMnC4bO';
const supabase = createClient(SUPABASE_URL, SUPABASE_KEY);

// =========================================================================
// CUSTOM SWAPON'S WORLD LOGO COMPONENT
// =========================================================================
const WH_VIEWS = [['stock', 'Stock', Package], ['report', 'Report', BarChart3]];
const SwaponLogo = ({ width = 150, dark = false }) => (
  <img src={dark ? '/brand/logo-dark.png' : '/brand/logo-white.png'} alt="Swapon's World — Always Be Different" style={{ width, height: 'auto', display: 'block' }} />
);

// =========================================================================
// DEPARTMENTS & STRICT ACCESS CONTROL
// =========================================================================
// Passwords are stored only as SHA-256 hashes. A department's password can be
// changed from the app; the new hash is saved in the database (config pw_<id>).
const hashPw = async (username, pw) => {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`swerp:${username.toLowerCase()}:${pw}`));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, '0')).join('');
};
const SESSION_KEY = 'swerp_session';
const nowHMStr = () => new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
const SESSION_HOURS = 12;

const USERS = [
  { id: 'dashboard', username: 'boss', pwHash: '73365b5a96be545611d49d7379219d69fe04240b079a22dfbe6fe2e209bb3990', name: 'Executive Dashboard', title: 'Boss Master Control, Analytics & Attendance Overview', icon: Crown, isBoss: true },
  { id: 'admin', username: 'admin', pwHash: '39bce0a79fb5c95ed94c885212a10463dbe6fb99feb2af38ef081704559a1e1e', name: 'Admin Department', title: 'Daily Attendance Sheet (Head Office, Shift & Factory)', icon: ShieldCheck, isBoss: false },
  { id: 'manager', username: 'gm', pwHash: 'ee9f79e4e81f384bdbfd42c3293272e57daab4ab154949b95ccbf7a5a2a86294', name: 'General Manager', title: '18-Point Daily Operations & Approval', icon: LayoutDashboard, isBoss: false },
  { id: 'head_sales', username: 'sales', pwHash: 'd399a9d63a90d8acd1f6ac8de15f948ef50821fba23c76c3e67a6e49b209650a', name: 'Head of Operation', title: 'Daily Operations, Team & Fulfillment Strategy', icon: TrendingUp, isBoss: false },
  { id: 'senior_accounts', username: 'accounts', pwHash: '6e96fd37ca1899f5f7f5f4b83d587a0745111d57abd5f8557b8f19616160c8cd', name: 'Senior Accounts', title: 'Daily Ledger, Audit & Financial Report', icon: Calculator, isBoss: false },
  { id: 'creative_it', username: 'creative', pwHash: 'a75cc7c614428178eca7b0898f2cd365573103264690d552e28642fffb3dd0db', name: 'Creative IT', title: 'Video Editor, Graphic Design & Videographer', icon: Palette, isBoss: false },
  { id: 'marketing', username: 'marketing', pwHash: '624050d71339bbfe19106c91004c38623028f910b0f16f3c88a1f9946f20cc62', name: 'Digital Marketing', title: '18-Point Campaign, Ads & Growth', icon: Megaphone, isBoss: false },
  { id: 'cc_coordinator', username: 'coordinator', pwHash: 'a2d98fa31c1cbc494b0eff4a839be341ca045213c41dca8614cb00165ba8c58a', name: 'Call Center Coordinator', title: 'Call Operations & Order Verification', icon: Headphones, isBoss: false },
  { id: 'cc_leader_morning', username: 'leader_morning', pwHash: 'aac8392080ef885911e4c6ace261542f29287f63d426aeef427c548ca6f27bf1', name: 'Call Center Team Leader (Morning)', title: 'Morning Shift (9:00 AM) Agent Supervision & Follow-up', icon: UserCheck, isBoss: false },
  { id: 'cc_leader_evening', username: 'leader_evening', pwHash: 'bab5cc4729ee741a3edddb114b21be53ee8a9356f45f8dd9ae48bb1bcafd5a65', name: 'Call Center Team Leader (Evening)', title: 'Evening Shift Agent Supervision & Follow-up', icon: UserCheck, isBoss: false },
  { id: 'reception', username: 'reception', pwHash: 'e1ac1e6e3caae7b24290c0fc409c0b4906fba0b1d3c4d9019c5027a357b2c97c', name: 'Reception Desk', title: 'Visitor, Courier & Front Office Log', icon: BellRing, isBoss: false },
  { id: 'orders', username: 'orders', pwHash: '3924ca95f26ccd78db0e6632922352d45a327de8e398d3e88187dd568da71243', name: 'Order Management', title: 'অর্ডার, কুরিয়ার ও ডেলিভারি ট্র্যাকিং', icon: ShoppingCart, isBoss: false },
  { id: 'factory', username: 'factory', pwHash: 'c361effb0fbc11c950d3b8d528fd5cb09630e94e523a6ff70987e16b461d5c75', name: 'Factory Manager', title: "Swapon's World & Stone Rose Production", icon: Factory, isBoss: false },
  { id: 'fabric_stock', username: 'fabric', pwHash: '73d4fc8b77487466049eaf0bff31db6904eac20245ef3f41ad308648705a52ad', name: 'Fabric Stock Entry', title: 'Cloth Inventory, Cost & Shortage Ledger', icon: Layers, isBoss: false },
  { id: 'warehouse', username: 'warehouse', pwHash: '9c53c011f1505ac6a7bd646b2cf45bf2e332354f6b3b2db3bbaa78fe03bd1ea6', name: 'Warehouse', title: 'Stock by Brand, Product, Code & Size', icon: Warehouse, isBoss: false },
];

const DEPT_GROUPS = [
  { label: 'Boss Master View', ids: ['dashboard'] },
  { label: 'Administration & Management', ids: ['admin', 'manager'] },
  { label: 'Sales & Marketing', ids: ['head_sales', 'marketing', 'creative_it'] },
  { label: 'Customer Operations', ids: ['cc_coordinator', 'cc_leader_morning', 'cc_leader_evening', 'reception'] },
  { label: 'Production & Inventory', ids: ['factory', 'fabric_stock', 'warehouse'] },
  { label: 'Finance', ids: ['senior_accounts'] },
];

// =========================================================================
// DEFAULT ATTENDANCE ROSTERS
// =========================================================================
const DEFAULT_HEAD_OFFICE_ROSTER = [
  { sl: 1, dept: 'Head Office', name: 'Rezaur Rahman', shift: '10:00', status: 'Present' },
  { sl: 2, dept: 'Head Office', name: 'Mohammad Fazle Rabbi', shift: '10:00', status: 'Present' },
  { sl: 3, dept: 'Head Office', name: 'Akash', shift: '10:00', status: 'Late' },
  { sl: 4, dept: 'Head Office', name: 'Omar Faruk', shift: '10:00', status: 'Present' },
  { sl: 5, dept: 'Head Office', name: 'Hasibul Hossain', shift: '10:00', status: 'Present' },
  { sl: 6, dept: 'Head Office', name: 'Soad', shift: '10:00', status: 'Present' },
  { sl: 7, dept: 'Head Office', name: 'Mahadi', shift: '10:00', status: 'Present' },
  { sl: 8, dept: 'Head Office', name: 'Rasel', shift: '10:00', status: 'Present' },
  { sl: 9, dept: 'Head Office', name: 'Nodi', shift: '10:00', status: 'Present' },
  { sl: 10, dept: 'Head Office', name: 'Arafat', shift: '10:00', status: 'Present' },
  { sl: 11, dept: 'Call Center Morning Team', name: 'Rakib', shift: '9:00', status: 'Present' },
  { sl: 12, dept: 'Call Center Morning Team', name: 'Raheli Jinnat', shift: '9:00', status: 'Day Off' },
  { sl: 13, dept: 'Call Center Morning Team', name: 'Shirin', shift: '9:00', status: 'Present' },
  { sl: 14, dept: 'Call Center Morning Team', name: 'Faria', shift: '9:00', status: 'Present' },
  { sl: 15, dept: 'Call Center Morning Team', name: 'Arif', shift: '9:00', status: 'Day Off' },
  { sl: 16, dept: 'Call Center Morning Team', name: 'Tania', shift: '9:00', status: 'Present' },
  { sl: 17, dept: 'Call Center Morning Team', name: 'Sanjana', shift: '9:00', status: 'Present' },
  { sl: 18, dept: 'Call Center Morning Team', name: 'Farzana', shift: '9:00', status: 'Present' },
  { sl: 19, dept: 'Call Center Morning Team', name: 'Jakir', shift: '9:00', status: 'Present' },
  { sl: 20, dept: 'Call Center Morning Team', name: 'Shanta Moni', shift: '9:00', status: 'Present' },
  { sl: 21, dept: 'Call Center Morning Team', name: 'Samir', shift: '9:00', status: 'Absent' },
  { sl: 22, dept: 'Call Center Morning Team', name: 'Eram', shift: '9:00', status: 'Present' },
  { sl: 24, dept: 'Call Center Morning Team', name: 'Shuvro', shift: '9:00', status: 'Present' },
  { sl: 25, dept: 'Service Team', name: 'Samir Hossain', shift: '-', status: 'Leave' },
  { sl: 26, dept: 'Whole Sale', name: 'Rakib', shift: '10:00', status: 'Present' },
  { sl: 27, dept: 'WearHouse', name: 'Md. Simul Ahmed', shift: '10:00', status: 'Present' },
  { sl: 28, dept: 'WearHouse', name: 'Fahim Ahmed', shift: '10:00', status: 'Present' },
  { sl: 29, dept: 'WearHouse', name: 'Md Shojon Shikdar', shift: '10:00', status: 'Present' },
  { sl: 30, dept: 'Mirpur Shop', name: 'Imran Khan', shift: '10:00', status: 'Present' },
  { sl: 31, dept: 'Mirpur Shop', name: 'Sifat', shift: '10:00', status: 'Present' },
  { sl: 32, dept: 'Mirpur Shop', name: 'Tazul Islam', shift: '10:00', status: 'Present' },
  { sl: 33, dept: 'Dinajpur Shop', name: 'Md. Faysal Kabir', shift: '10:00', status: 'Present' },
  { sl: 34, dept: 'Dinajpur Shop', name: 'Shoron', shift: '10:00', status: 'Present' },
  { sl: 35, dept: 'Sylhet Shop', name: 'Ahmed Kamran', shift: '10:00', status: 'Late' },
  { sl: 36, dept: 'Sylhet Shop', name: 'Mizan Ahmed', shift: '10:00', status: 'Present' },
  { sl: 37, dept: 'Sylhet Shop', name: 'Akib', shift: '10:00', status: 'Present' },
];

const DEFAULT_AFTERNOON_ROSTER = [
  { sl: 1, dept: 'WearHouse', name: 'Akik Khan', shift: '12:00', status: 'Present' },
  { sl: 2, dept: 'WearHouse', name: 'Sheikh Asifur Rahman', shift: '12:00', status: 'Absent' },
  { sl: 3, dept: 'Service Team', name: 'Sabit Shanto', shift: '12:00', status: 'Present' },
  { sl: 4, dept: 'Service Team', name: 'Tushar', shift: '11:00', status: 'Late' },
];

const DEFAULT_FACTORY_ATTENDANCE = [
  { id: 'f1', dept: 'Sewing', post: 'Floor Incharge', total: 1, present: 1 },
  { id: 'f2', dept: 'Sewing', post: 'Supervisor', total: 0, present: 0 },
  { id: 'f3', dept: 'Sewing', post: 'Operator', total: 23, present: 23 },
  { id: 'f4', dept: 'Sewing', post: 'Helper', total: 13, present: 12 },
  { id: 'f5', dept: 'Sewing', post: 'Iron-Line', total: 2, present: 2 },
  { id: 'f6', dept: 'Sewing', post: 'Inporter', total: 1, present: 0 },
  { id: 'f7', dept: 'Sewing', post: 'Store Keeper', total: 1, present: 1 },
  { id: 'f8', dept: 'Printing', post: 'Supervisor', total: 0, present: 0 },
  { id: 'f9', dept: 'Printing', post: 'Operator', total: 3, present: 3 },
  { id: 'f10', dept: 'Printing', post: 'Bichani', total: 1, present: 1 },
  { id: 'f11', dept: 'Printing', post: 'DryerMan', total: 0, present: 0 },
  { id: 'f12', dept: 'Printing', post: 'Helper', total: 3, present: 2 },
  { id: 'f13', dept: 'Cutting', post: 'Cutting Master', total: 1, present: 1 },
  { id: 'f14', dept: 'Cutting', post: 'Cutting Man', total: 1, present: 1 },
  { id: 'f15', dept: 'Cutting', post: 'Helper', total: 2, present: 1 },
  { id: 'f16', dept: 'Button, QC & Finishing', post: 'Button Man', total: 2, present: 2 },
  { id: 'f17', dept: 'Button, QC & Finishing', post: 'Button Helper', total: 3, present: 1 },
  { id: 'f18', dept: 'Button, QC & Finishing', post: 'QC', total: 2, present: 2 },
  { id: 'f19', dept: 'Button, QC & Finishing', post: 'Finishing Helper', total: 3, present: 3 },
  { id: 'f20', dept: 'Button, QC & Finishing', post: 'Finishing (Suta)', total: 1, present: 1 },
  { id: 'f21', dept: 'Iron & Packaging', post: 'Boilar Man', total: 1, present: 1 },
  { id: 'f22', dept: 'Iron & Packaging', post: 'Folding Man', total: 1, present: 1 },
];

// =========================================================================
// DEFAULT CATEGORIES & RESPONSIBILITIES
// =========================================================================
const INITIAL_GM_AREAS = [
  '1. Daily Business Overview – পুরো কোম্পানির দৈনিক কার্যক্রম পর্যবেক্ষণ',
  '2. Sales Target Monitoring – Daily, Weekly ও Monthly Target বনাম Achievement',
  '3. Department Performance Monitoring – সকল বিভাগের কাজ ও ফলাফল যাচাই',
  '4. Call Center Monitoring – Call, Message, Order Confirmation ও Sales Performance',
  '5. Digital Marketing Monitoring – Content, Design, Video ও Campaign Performance',
  '6. E-Commerce Monitoring – Website Order ও Online Sales পর্যবেক্ষণ',
  '7. Order Management – Pending, Confirmed, Cancelled ও Delivered Order Review',
  '8. Employee Performance Evaluation – কর্মী ও Team Leader-এর KPI মূল্যায়ন',
  '9. Attendance & Leave Management – উপস্থিতি, ছুটি ও Duty Monitoring',
  '10. Inventory & Stock Monitoring – Stock Balance ও Shortage Review',
  '11. Warehouse & Delivery Monitoring – Packing, Dispatch ও Delivery Status',
  '12. Accounts & Financial Review – Income, Expense ও Profit/Loss Monitoring',
  '13. Customer Complaint Management – Customer Issues ও Escalation সমাধান',
  '14. Task Assignment & Follow-up – Department-wise Task Assign ও Deadline Monitoring',
  '15. Approval Management – Leave, Expense ও Operational Approval',
  '16. Operational Problem Solving – প্রতিষ্ঠানের দৈনন্দিন সমস্যা সমাধান',
  '17. Weekly & Monthly Performance Review – Business ও Department Analysis',
  '18. Business Growth Planning – Sales Growth, Cost Control ও Future Business Strategy'
];

const INITIAL_SALES_AREAS = [
  '1. Sales Strategy & Target Planning', '2. Online Sales Management', '3. Showroom Sales Management',
  '4. Sales Team Management', '5. Sales Performance Monitoring', '6. Customer Relationship Management',
  '7. Stock & Product Coordination', '8. Sales Growth & Reporting'
];

const INITIAL_DM_AREAS = [
  '1. Digital Marketing Strategy', '2. Campaign Management', '3. Facebook Page Management',
  '4. Content Planning', '5. Content Performance Analysis', '6. Video Production Management',
  '7. Graphic Design Management', '8. Paid Advertising Management', '9. Advertisement Budget Control',
  '10. Audience Targeting', '11. Lead Generation', '12. Customer Engagement Management',
  '13. Website Traffic Monitoring', '14. Digital Sales Monitoring', '15. Competitor Analysis',
  '16. Brand Awareness Development', '17. Digital Team Management', '18. Marketing Performance Reporting'
];

const INITIAL_CC_COORD_AREAS = [
  '1. Daily Call Center Operations Management', '2. Team Task Distribution & Coordination',
  '3. Daily Sales Target Monitoring', '4. Customer Call & Follow-up Monitoring',
  '5. Order Confirmation & Verification', '6. Agent Performance Monitoring',
  '7. Customer Complaint & Issue Management', '8. Daily Sales & Performance Reporting'
];

const INITIAL_CC_LEADER_AREAS = [
  '1. Agent Daily Supervision', '2. Team Attendance & Shift Check',
  '3. Follow-up Call Monitoring', '4. Agent Target vs Achievement',
  '5. Order Cancel/Return Reason Review', '6. Agent Coaching & Feedback',
  '7. Daily Team Report to Coordinator'
];

const INITIAL_RECEPTION_AREAS = [
  '1. Visitor Management', '2. Guest Reception & Assistance', '3. Visitor Entry & Exit Recording',
  '4. Meeting & Appointment Management', '5. Courier & Parcel Receiving/Dispatch',
  '6. Official Document Receiving & Distribution', '7. Daily Reception Activity Reporting'
];

const INITIAL_ACCOUNTS_AREAS = [
  '1. Vendor Statement', '2. Cash In & Cash Out', '3. Courier Report',
  '4. Salary', '5. Daily Expense', '6. Rent'
];

const INITIAL_SWAPON_FACTORY_CATS = [
  '1. Panjabi Embroidery', '2. Panjabi Screen Print', '3. Sublimation Panjabi',
  '4. Total Panjabi', '5. Kameez Screen Print', '6. Kameez Sublimation',
  '7. Half Shirt', '8. Dhoti', '9. Bomber Jacket', '10. Maggi Jacket',
  '11. Hoodies', '12. Long Sleeve T-Shirt', '13. Winter Jacket',
  '14. Sweat Shirt', '15. Tanktop'
];

const INITIAL_STONE_ROSE_CATS = [
  '1. Jacket Tracksuit', '2. Hoodies Tracksuit', '3. Maggi Tracksuit',
  '4. Summer Tracksuit', '5. Jacket', '6. Hoodies', '7. Polo', '8. Trouser'
];

const INITIAL_STUDIO_TASKS = [
  {
    id: 'task-vid-1',
    title: 'সামার সেলস টিকটক ও ইনস্টাগ্রাম রিলস ভার্টিক্যাল কাট (৯:১৬)',
    assignee: 'video_editor',
    assigneeName: 'ভিডিও এডিটর',
    department: 'video',
    deadlineCategory: 'today',
    dueDate: 'আজ সন্ধ্যা ৬:০০ (Today)',
    completed: false,
    isUrgent: true,
    referenceVideoUrl: 'https://youtube.com/shorts/sample-reels-reference',
    scriptText: `[হুক (০-৩ সেকেন্ড)]:
"আপনি কি জানেন আপনার বিজনেসের সেলস ৩০% কমে যেতে পারে মাত্র একটি ভুলের কারণে?"

[বডি (৩-২০ সেকেন্ড)]:
"স্বপনস ওয়ার্ল্ড এর প্রিমিয়াম ভিডিও প্রোডাকশন দিয়ে আপনার ব্র‍্যান্ডকে নিয়ে যান অনন্য উচ্চতায়। হাই-কোয়ালিটি সিনেমাটিক ফুটেজ ও ট্রেন্ডিং বিটস।"

[কল টু অ্যাকশন (২০-৩০ সেকেন্ড)]:
"দেরি না করে আজই বায়োতে দেওয়া লিংকে ক্লিক করুন অথবা ইনবক্সে মেসেজ পাঠান!"`,
    notes: 'প্রথম ৩ সেকেন্ডের হুক, ফাস্ট ট্রানজিশন এবং ট্রেন্ডিং সাউন্ড এফেক্টস সিঙ্ক করবেন। ড্রাইভ থেকে ফুটেজ ফোল্ডার লিঙ্ক করুন।',
  },
  {
    id: 'task-vid-2',
    title: 'ভয়েসওভার ও সাউন্ড সিঙ্ক মাস্টার (Voiceover & Audio)',
    assignee: 'video_editor',
    assigneeName: 'ভিডিও এডিটর',
    department: 'video',
    deadlineCategory: 'today',
    dueDate: 'আজ রাত ৮:০০ (Today)',
    completed: false,
    isUrgent: true,
    referenceVideoUrl: 'https://drive.google.com/file/d/voiceover-audio-reference/view',
    scriptText: `[ভয়েসওভার মাস্টার স্ক্রিপ্ট — স্বপনস ওয়ার্ল্ড ক্রিয়েটিভ স্টুডিও]:
"সঠিক পরিকল্পনাই একটি সফল ব্র্যান্ডের মূল ভিত্তি। প্রতিটি ভিজ্যুয়াল, প্রতিটি কালার টোন আর প্রতিটি কাট—আমরা সাজিয়ে তুলি আপনার স্বপ্নের মতো করে। কারণ আপনার গল্পটি অসাধারণ হতে বাধ্য।"`,
    notes: 'ভয়েসওভার ক্লিন করা, ব্যাকগ্রাউন্ড নয়েজ রিমুভ ও সাউন্ড লেভেল -14 LUFS নরম্যালাইজেশন।',
  },
  {
    id: 'task-vid-3',
    title: 'প্রোডাক্ট টিজার ও বি-রোল কাট — রিভিশন পেন্ডিং',
    assignee: 'video_editor',
    assigneeName: 'ভিডিও এডিটর',
    department: 'video',
    deadlineCategory: 'tomorrow',
    dueDate: 'কালকের ভেতরেই শেষ করতে হবে',
    completed: false,
    statusState: 'not_done',
    referenceVideoUrl: 'https://youtube.com/shorts/product-teaser-sample',
    scriptText: `[টিজার টেক্সট সুপার ও ভয়েসওভার]:
"আগামীকাল আসছে নতুন চমক। চোখ রাখুন স্বপনস ওয়ার্ল্ড পেইজে!"`,
    notes: 'হেডের রিভিউ নোট: মিউজিকের বিটের সাথে কাট ফাস্ট করতে হবে। আগের কাজ এখনও সম্পন্ন হয় নাই।',
  },
  {
    id: 'task-vid-4',
    title: 'ইউটিউব ফুল ডকুমেন্টারি ভিডিও কাট ও কালার গ্রেডিং (১৬:৯)',
    assignee: 'video_editor',
    assigneeName: 'ভিডিও এডিটর',
    department: 'video',
    deadlineCategory: '7days',
    dueDate: 'আগামী ৭ দিনের ভেতর (7 Days)',
    completed: false,
    referenceVideoUrl: 'https://youtube.com/watch?v=sample-documentary-grade',
    scriptText: `[ডকুমেন্টারি ভয়েসওভার পর্ব ০১]:
"ঢাকার বুকে ক্রিয়েটিভ ইন্ডাস্ট্রির নতুন বিপ্লব শুরু হয়েছিল এই স্টুডিও থেকেই..."`,
    notes: '১৬:৯ ইউটিউব মাস্টার কাট, বি-রোল সিঙ্ক, সাউন্ড ডিজাইন ও Rec.709 কালার গ্রেডিং।',
  },
  {
    id: 'task-vid-5',
    title: 'ইউটিউব ইন্ট্রো ও মোশন গ্রাফিক্স কাট',
    assignee: 'video_editor',
    assigneeName: 'ভিডিও এডিটর',
    department: 'video',
    deadlineCategory: 'today',
    dueDate: 'আজ দুপুর ২:০০',
    completed: true,
    statusState: 'completed',
    referenceVideoUrl: 'https://youtube.com/watch?v=intro-motion-ref',
    notes: 'ফাইনাল রেন্ডার সম্পন্ন হয়েছে এবং ড্রাইভ স্টুডিও ফোল্ডারে আপলোড করা আছে।',
  },
  {
    id: 'task-des-1',
    title: 'সামার কালেকশন সোশ্যাল মিডিয়া ব্যানার সেট (১০৮০x১০৮০)',
    assignee: 'designer',
    assigneeName: 'গ্রাফিক ডিজাইনার',
    department: 'design',
    deadlineCategory: 'today',
    dueDate: 'আজ দুপুর ৩:০০ (Today)',
    completed: false,
    isUrgent: true,
    scriptText: `[ব্যানার টেক্সট ও টাইপোগ্রাফি]:
"SUMMER DROP 2026 • FLAT 40% OFF"`,
    notes: 'ফেসবুক ও ইনস্টাগ্রাম স্কয়ার পোস্ট এবং স্টোরি সাইজ প্রস্তুত করতে হবে।',
  },
  {
    id: 'task-sht-1',
    title: 'নতুন প্রোডাক্ট ক্যাম্পেইন — আউটডোর শুট',
    assignee: 'videographer',
    assigneeName: 'সিনেমাটোগ্রাফার / শুটার',
    department: 'shoot',
    deadlineCategory: 'today',
    dueDate: 'আজ দুপুর ২:৩০ PM (Today)',
    completed: false,
    isUrgent: true,
    location: 'ধানমন্ডি লেক ও আউটডোর স্পট',
    shootTime: 'দুপুর ২:৩০ PM – ৫:০০ PM',
    notes: 'ন্যাচারাল গোল্ডেন আওয়ার লাইটিং ও স্লো-মোশন ক্লোজ-আপ শট। ফুটেজ ড্রাইভে ব্যাকআপ করতে হবে।',
  },
];

const INITIAL_STUDIO_FILES = [
  {
    id: 'file-vid-1',
    title: 'সামার সেলস ৯:১৬ ভার্টিক্যাল রিলস — ড্রাফট রেন্ডার',
    fileName: 'Summer_Reels_Hook_V3_4K.mp4',
    fileType: 'video',
    fileFormat: 'MP4 (4K 60fps)',
    fileSize: '285 MB',
    driveUrl: 'https://drive.google.com/drive/folders/swapons_world_video',
    owner: 'video_editor',
    ownerName: 'ভিডিও এডিটর',
    status: 'ready_for_review',
    uploadedAt: '২১ নভেম্বর, দুপুর ০১:১৫',
    notes: 'কালার গ্রেডিং Rec.709 স্ট্যান্ডার্ড এবং সাউন্ড লেভেল -14 LUFS নরম্যালাইজ করা হয়েছে।',
  },
  {
    id: 'file-vid-3',
    title: 'টিকটক প্রোডাক্ট অ্যাডভার্টাইজমেন্ট প্রজেক্ট ফাইল',
    fileName: 'Tiktok_Product_Ad_Cut_Final.prproj',
    fileType: 'project',
    fileFormat: 'Premiere Pro (.prproj)',
    fileSize: '32 MB',
    driveUrl: 'https://drive.google.com/drive/folders/swapons_world_video',
    owner: 'video_editor',
    ownerName: 'ভিডিও এডিটর',
    status: 'approved',
    uploadedAt: '২০ নভেম্বর, সন্ধ্যা ০৭:০০',
    notes: 'সম্পূর্ণ প্রোজেক্ট ফাইল অ্যাপ্রুভড এবং ড্রাইভে ব্যাকআপ সংরক্ষিত।',
  },
];

const ORDER_STATUSES = ['Pending', 'Confirmed', 'Shipped', 'Delivered', 'Cancelled', 'Returned'];
const COURIERS = ['Pathao', 'RedX', 'SteadFast', 'Paperfly', 'Other'];
const ORDER_TONE = { Pending: 'amber', Confirmed: 'blue', Shipped: 'indigo', Delivered: 'green', Cancelled: 'red', Returned: 'red' };

// =========================================================================
// HELPERS
// =========================================================================
const localDateStr = (d = new Date()) => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};
const dateOfISO = (iso) => (iso ? localDateStr(new Date(iso)) : localDateStr());
const isDoneStatus = (s) => s === 'Done' || s === 'Completed';
const formatCleanTitle = (rawTitle) => (rawTitle ? rawTitle.replace(/^\[\d{4}-\d{2}-\d{2}\]\s*/, '').replace(/\[(FROM|DUE|TO):[^\]]*\]\s*/g, '') : '');
const isRecordRole = (role) => typeof role === 'string' && role.startsWith('rec:');
const num = (v) => Number(v || 0);
const money = (v) => `৳${num(v).toLocaleString()}`;
const healthColor = (pct, hasData) => (!hasData ? '#CBD5E1' : pct >= 70 ? '#15803D' : pct >= 40 ? '#D97706' : '#B91C1C');

// =========================================================================
// DESIGN SYSTEM + CREATIVE STUDIO STYLES
// =========================================================================
const ENTERPRISE_CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Hind+Siliguri:wght@400;500;600;700&family=Inter:wght@400;500;600;700;800&display=swap');

  :root {
    --bg: #F3F5F9;
    --surface: #FFFFFF;
    --surface-2: #F8FAFC;
    --border: #E3E8EF;
    --border-strong: #CBD5E1;
    --text: #1F2937;
    --text-strong: #0F172A;
    --muted: #64748B;
    --navy: #0B1F3A;
    --navy-2: #12294A;
    --navy-line: #1E3A5F;
    --primary: #1D4ED8;
    --primary-hover: #1E40AF;
    --primary-soft: #EAF0FE;
    --green: #15803D;  --green-soft: #E7F6EC;
    --amber: #B45309;  --amber-soft: #FEF3E2;
    --red: #B91C1C;    --red-soft: #FDECEC;
    --purple: #6D28D9; --purple-soft: #F1EBFE;
    --indigo: #4338CA; --indigo-soft: #ECEBFD;
    --radius: 14px;
    --shadow: 0 1px 2px rgba(15,23,42,.04), 0 4px 14px -6px rgba(15,23,42,.08);
    --font-bn: 'Hind Siliguri', 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
    --font-num: 'Inter', 'Hind Siliguri', sans-serif;
  }

  html, body, #root {
    margin: 0 !important; padding: 0 !important; width: 100% !important;
    min-height: 100vh !important; background: var(--bg) !important; color: var(--text) !important;
    font-family: var(--font-bn) !important;
    line-height: 1.55; overflow-x: hidden; -webkit-font-smoothing: antialiased;
  }
  #root { text-align: left !important; max-width: none !important; display: block !important; }
  *, *::before, *::after { box-sizing: border-box; }
  h1, h2, h3, h4, p { margin: 0; text-align: left; letter-spacing: 0; }
  h1, h2, h3, h4 { font-weight: 800; }
  button, input, select, textarea { font-family: inherit; }
  .login-brand h1, .banner h2, .hero h2 { color: #FFFFFF !important; }
  .page-title, .card-title { color: var(--text-strong) !important; }
  .stat-label, .stat-sub, .stat-value { text-align: left; }
  .stat-value, .erp-table .num, .date-pill, .bar-val { font-family: var(--font-num); font-variant-numeric: tabular-nums; }

  @keyframes fadeUp { from { opacity: 0; transform: translateY(6px); } to { opacity: 1; transform: translateY(0); } }
  @keyframes spin { to { transform: rotate(360deg); } }
  .fade { animation: fadeUp .22s ease forwards; }
  .spin { animation: spin 1s linear infinite; }

  .app-shell { display: flex; width: 100%; min-height: 100vh; }
  .sidebar { width: 274px; background: var(--navy); color: #fff; display: flex; flex-direction: column; flex-shrink: 0; position: sticky; top: 0; height: 100vh; }
  .sidebar-brand { padding: 20px 18px 18px; display: flex; justify-content: center; border-bottom: 1px solid var(--navy-line); }
  .sidebar-scroll { flex: 1; overflow-y: auto; padding: 12px 12px; }
  .nav-group-label { font-size: 10.5px; font-weight: 700; letter-spacing: .09em; text-transform: uppercase; color: #7C93B3; padding: 14px 12px 6px; }
  .nav-item { width: 100%; display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 9px 12px; margin-bottom: 2px; border-radius: 10px; border: none; background: transparent; color: #C5D1E3; cursor: pointer; text-align: left; font-size: 13px; font-weight: 500; transition: background .15s, color .15s; }
  .nav-item:hover { background: rgba(255,255,255,.07); color: #fff; }
  .nav-item.active { background: var(--primary); color: #fff; font-weight: 700; }
  .nav-item.locked { color: #5B7092; }
  .nav-sub { display: grid; gap: 3px; margin: 4px 0 8px 19px; padding-left: 12px; border-left: 1.5px solid rgba(255,255,255,.18); } .nav-sub button { display: flex; align-items: center; gap: 9px; padding: 9px 12px; border: 0; border-radius: 10px; background: transparent; color: #C5D1E3; font: inherit; font-size: 13px; font-weight: 500; text-align: left; cursor: pointer; } .nav-sub button:hover { background: rgba(255,255,255,.07); color: #fff; } .nav-sub button.on { background: rgba(255,255,255,.14); color: #fff; font-weight: 700; }
  .nav-sub2 { display: grid; gap: 2px; margin: 2px 0 4px 17px; padding-left: 10px; border-left: 1.5px solid rgba(255,255,255,.14); } .nav-sub2 button { padding: 7px 10px; font-size: 12.5px; } .nav-sub2 button.on { background: rgba(255,255,255,.1); color: #fff; font-weight: 700; } .nav-sub > button.on[aria-expanded] { background: transparent; }
  .wr-switch { display: none; }
  .sidebar-foot { padding: 16px; border-top: 1px solid var(--navy-line); background: #081729; }

  .main-col { flex: 1; display: flex; flex-direction: column; min-width: 0; }
  .topbar { background: var(--surface); border-bottom: 1px solid var(--border); padding: 14px 32px; display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; position: sticky; top: 0; z-index: 30; }
  .crumbs { display: flex; align-items: center; gap: 10px; font-size: 13px; color: var(--muted); font-weight: 500; flex-wrap: wrap; }
  .crumbs strong { color: var(--text-strong); font-weight: 700; }
  .content { padding: 26px 32px 48px; width: 100%; max-width: 1560px; margin: 0 auto; }

  .card { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); padding: 22px; }
  .card + .card { margin-top: 20px; }
  .card-head { display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; margin-bottom: 16px; flex-wrap: wrap; }
  .card-title { font-size: 15px; font-weight: 700; color: var(--text-strong); }
  .card-sub { font-size: 12px; color: var(--muted); margin-top: 2px; }

  .page-header { display: flex; align-items: center; gap: 14px; margin-bottom: 20px; }
  .page-icon { width: 46px; height: 46px; border-radius: 12px; background: var(--primary-soft); color: var(--primary); display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .page-title { font-size: 20px; font-weight: 800; color: var(--text-strong); }
  .page-sub { font-size: 13px; color: var(--muted); margin-top: 2px; }

  .grid-kpi { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-bottom: 20px; }
  .grid-main { display: grid; grid-template-columns: minmax(0, 1.6fr) minmax(0, 1fr); gap: 20px; margin-bottom: 20px; }
  .grid-2 { display: grid; grid-template-columns: repeat(auto-fit, minmax(380px, 1fr)); gap: 20px; margin-bottom: 20px; }
  .grid-2 > .card, .grid-main > .card { margin-top: 0 !important; }

  .stat { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); padding: 18px 20px; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; text-align: left; }
  .stat-label { font-size: 12.5px; font-weight: 600; color: var(--muted); }
  .stat-value { font-size: 26px; font-weight: 800; color: var(--text-strong); margin: 6px 0 4px; line-height: 1.15; }
  .stat-sub { font-size: 12px; color: var(--muted); font-weight: 500; }
  .stat-icon { width: 40px; height: 40px; border-radius: 11px; display: flex; align-items: center; justify-content: center; flex-shrink: 0; }
  .tone-blue .stat-icon { background: var(--primary-soft); color: var(--primary); }
  .tone-green .stat-icon { background: var(--green-soft); color: var(--green); }
  .tone-amber .stat-icon { background: var(--amber-soft); color: var(--amber); }
  .tone-indigo .stat-icon { background: var(--indigo-soft); color: var(--indigo); }
  .tone-red .stat-icon { background: var(--red-soft); color: var(--red); }
  .tone-green .stat-sub.hl { color: var(--green); }

  .hero { position: relative; overflow: hidden; background: linear-gradient(120deg, #0B1F3A 0%, #1B3A68 55%, #2563EB 140%); color: #fff; border-radius: 20px; padding: 30px 34px; margin-bottom: 20px; display: flex; justify-content: space-between; align-items: center; gap: 22px; flex-wrap: wrap; box-shadow: 0 22px 44px -24px rgba(11,31,58,.75); }
  .hero-eyebrow { font-size: 12.5px; font-weight: 600; color: #9CC0F5; }
  .hero h2 { font-size: 28px; font-weight: 800; margin-top: 4px; color: #fff !important; }
  .hero p { font-size: 13px; color: #B9C7DC; margin-top: 6px; max-width: 540px; }
  .hero-chips { display: flex; gap: 10px; flex-wrap: wrap; }
  .hero-chip { background: rgba(255,255,255,.1); border: 1px solid rgba(255,255,255,.18); padding: 10px 16px; border-radius: 14px; font-size: 11.5px; font-weight: 600; color: #C9D8F0; min-width: 104px; }
  .hero-chip b { display: block; font-size: 20px; font-weight: 800; color: #fff; font-family: var(--font-num); margin-top: 2px; }

  .kpi-ring { background: var(--surface); border: 1px solid var(--border); border-radius: 16px; box-shadow: var(--shadow); padding: 18px 20px; display: flex; justify-content: space-between; align-items: center; gap: 12px; }
  .section-title { font-size: 14px; font-weight: 800; color: var(--text-strong); margin: 2px 0 12px; display: flex; align-items: center; gap: 8px; }
  .dept-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; }
  .dept-card { display: flex; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 14px; background: var(--surface); cursor: pointer; text-align: left; width: 100%; }
  .dept-card:hover { border-color: #93B4F8; }
  .dept-name { font-size: 13px; font-weight: 700; color: var(--text-strong); }
  .dept-meta { font-size: 11.5px; color: var(--muted); margin-top: 2px; }

  .feed-item { display: flex; gap: 12px; padding: 11px 0; border-bottom: 1px solid var(--border); }
  .feed-item:last-child { border-bottom: none; }
  .feed-dot { width: 9px; height: 9px; border-radius: 50%; margin-top: 7px; flex-shrink: 0; }
  .feed-title { font-size: 13px; font-weight: 600; color: var(--text-strong); }
  .feed-meta { font-size: 11.5px; color: var(--muted); margin-top: 2px; }

  .hbar-row { display: grid; grid-template-columns: 160px 1fr 90px; gap: 12px; align-items: center; margin-bottom: 11px; font-size: 13px; }
  .hbar-name { font-weight: 600; color: var(--text-strong); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
  .hbar-track { height: 10px; background: #E8EDF4; border-radius: 10px; overflow: hidden; }
  .hbar-fill { height: 100%; border-radius: 10px; background: linear-gradient(90deg, #1D4ED8, #38BDF8); }
  .hbar-val { text-align: right; font-weight: 800; color: var(--text-strong); font-family: var(--font-num); }

  .cat-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
  .cat-tile { border: 1px solid var(--border); border-radius: 12px; padding: 12px 14px; background: var(--surface-2); }
  .cat-tile.on { background: #fff; border-color: #C7D7FB; }
  .cat-tile .nm { font-size: 12px; font-weight: 600; color: var(--muted); }
  .cat-tile .pc { font-size: 22px; font-weight: 800; color: var(--text-strong); font-family: var(--font-num); margin-top: 4px; }
  .cat-tile.off .pc { color: #CBD5E1; }

  .sel-bar { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; background: var(--red-soft); border: 1px solid #F5C2C2; border-radius: 10px; padding: 10px 14px; margin-bottom: 12px; font-size: 13px; font-weight: 600; color: var(--red); }
  .chk { width: 17px; height: 17px; accent-color: var(--primary); cursor: pointer; }
  .erp-table tbody tr.rowsel, .erp-table tbody tr.rowsel td { background: #EAF1FF !important; }

  .input { width: 100%; background: var(--surface-2); color: var(--text-strong); border: 1px solid var(--border-strong); border-radius: 10px; padding: 10px 12px; font-size: 13.5px; outline: none; }
  .input:focus { border-color: var(--primary); background: #fff; }
  .field { display: flex; flex-direction: column; gap: 5px; text-align: left; }
  .field > span { font-size: 12px; font-weight: 600; color: var(--muted); }
  .form-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr)); gap: 14px; align-items: end; }
  .form-row { display: flex; gap: 12px; flex-wrap: wrap; align-items: center; }
  .form-row .grow { flex: 1 1 240px; }
  .divider-dash { margin-top: 16px; padding-top: 16px; border-top: 1px dashed var(--border-strong); display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }

  .btn { display: inline-flex; align-items: center; justify-content: center; gap: 6px; padding: 10px 18px; border-radius: 10px; border: 1px solid transparent; font-weight: 700; font-size: 13px; cursor: pointer; white-space: nowrap; }
  .btn-primary { background: var(--primary); color: #fff; }
  .btn-primary:hover { background: var(--primary-hover); }
  .btn-dark { background: var(--navy); color: #fff; }
  .btn-ghost { background: var(--surface); color: var(--text-strong); border-color: var(--border-strong); }
  .btn-danger { background: var(--red); color: #fff; }
  .btn-sm { padding: 6px 12px; font-size: 12px; border-radius: 8px; }
  .btn-done { background: #fff; color: var(--green); border-color: var(--green); }
  .btn-done.on, .btn-done:hover { background: var(--green); color: #fff; }
  .btn-pending { background: #fff; color: var(--amber); border-color: #D97706; }
  .btn-pending.on, .btn-pending:hover { background: #D97706; color: #fff; }
  .btn-absent { background: #fff; color: var(--red); border-color: var(--red); }
  .btn-absent.on, .btn-absent:hover { background: var(--red); color: #fff; }
  .btn-icon-del { background: var(--red-soft); color: var(--red); padding: 6px 8px; border-radius: 8px; border: none; cursor: pointer; display: inline-flex; }
  .btn-block { width: 100%; }

  .tab-row { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 16px; }
  .tab { display: inline-flex; align-items: center; gap: 8px; padding: 10px 18px; border-radius: 10px; border: 1px solid var(--border-strong); background: var(--surface); color: var(--text-strong); font-weight: 700; font-size: 13px; cursor: pointer; }
  .tab.active { background: var(--primary); color: #fff; border-color: var(--primary); }
  .subtab { padding: 8px 16px; border-radius: 9px; border: none; background: #EEF2F7; color: var(--text-strong); font-weight: 700; font-size: 13px; cursor: pointer; }
  .subtab.active { background: var(--navy); color: #fff; }

  .table-wrap { overflow-x: auto; border: 1px solid var(--border); border-radius: 10px; }
  .erp-table { width: 100%; border-collapse: collapse; font-size: 13.5px; text-align: left; }
  .erp-table thead th { position: sticky; top: 0; background: #EEF2F7; color: #475569; font-size: 11.5px; font-weight: 700; text-transform: uppercase; letter-spacing: .05em; padding: 11px 14px; border-bottom: 1px solid var(--border-strong); white-space: nowrap; }
  .erp-table tbody td { padding: 10px 14px; border-bottom: 1px solid var(--border); vertical-align: middle; color: var(--text); }
  .erp-table tbody tr:nth-child(even) { background: #FAFBFD; }
  .erp-table tbody tr:last-child td { border-bottom: none; }
  .erp-table tfoot td { padding: 12px 14px; background: #EEF2F7; font-weight: 800; color: var(--text-strong); border-top: 1px solid var(--border-strong); }
  .erp-table .num { text-align: right; font-variant-numeric: tabular-nums; }
  .ta-right { text-align: right !important; }
  .row-done td { color: #6B7280; }
  .row-done .task-text { text-decoration: line-through; }
  .task-text { font-weight: 600; color: var(--text-strong); }
  .empty { text-align: center; padding: 36px 16px !important; color: var(--muted); font-size: 13px; }
  .toolbar { display: flex; gap: 8px; flex-wrap: wrap; align-items: center; }
  .search-box { position: relative; }
  .search-box svg { position: absolute; left: 11px; top: 50%; transform: translateY(-50%); color: var(--muted); }
  .search-box .input { padding-left: 33px; width: 200px; }

  .badge { display: inline-block; padding: 3px 10px; border-radius: 999px; font-size: 11.5px; font-weight: 700; white-space: nowrap; }
  .badge.green { background: var(--green-soft); color: var(--green); }
  .badge.amber { background: var(--amber-soft); color: var(--amber); }
  .badge.blue { background: var(--primary-soft); color: var(--primary); }
  .badge.red { background: var(--red-soft); color: var(--red); }
  .badge.purple { background: var(--purple-soft); color: var(--purple); }
  .badge.gray { background: #EEF2F7; color: #475569; }
  .badge.indigo { background: var(--indigo-soft); color: var(--indigo); }

  .progress { width: 100%; height: 8px; background: #E8EDF4; border-radius: 8px; overflow: hidden; }
  .progress > div { height: 100%; background: var(--primary); border-radius: 8px; }

  .list-item { display: flex; justify-content: space-between; align-items: center; gap: 12px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px; margin-bottom: 8px; background: var(--surface); flex-wrap: wrap; }
  .list-item.done { background: #F2FAF5; }
  .list-title { font-weight: 700; font-size: 14px; color: var(--text-strong); }
  .list-meta { font-size: 12px; color: var(--muted); margin-top: 2px; }
  .soft-box { text-align: center; padding: 26px; color: var(--muted); background: var(--surface-2); border-radius: 10px; font-size: 13px; }

  .bars { display: flex; align-items: flex-end; gap: 10px; height: 150px; padding-top: 8px; }
  .bar-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; height: 100%; gap: 6px; min-width: 0; }
  .bar-track { width: 100%; max-width: 34px; flex: 1; display: flex; align-items: flex-end; }
  .bar-solid { width: 100%; background: linear-gradient(180deg, #38BDF8, #1D4ED8); border-radius: 6px 6px 2px 2px; min-height: 3px; }
  .bar-label { font-size: 10.5px; color: var(--muted); font-weight: 600; }
  .bar-val { font-size: 11px; font-weight: 700; color: var(--text-strong); }

  .cal-bar { position: relative; margin-bottom: 20px; }
  .cal-bar-inner { width: fit-content; max-width: 100%; margin: 0 auto; background: rgba(255,255,255,.9); backdrop-filter: blur(10px); border: 1px solid rgba(15,23,42,.08); border-radius: 999px; box-shadow: 0 14px 34px -16px rgba(15,37,71,.45); padding: 10px 12px; display: flex; justify-content: center; align-items: center; gap: 18px; flex-wrap: wrap; } .cal-bar-inner .btn, .cal-bar-inner .date-pill { border-radius: 999px; }
  @media (max-width: 760px) { .cal-bar-inner { border-radius: 24px; gap: 10px; } }
  .date-pill { background: var(--primary-soft); color: var(--primary); padding: 4px 12px; border-radius: 8px; font-weight: 800; font-size: 12.5px; border: 1px solid #C7D7FB; }
  .cal-pop { position: absolute; top: calc(100% + 10px); left: 0; right: 0; margin: 0 auto; z-index: 60; width: 340px; max-width: 92vw; background: var(--navy); color: #fff; border-radius: 14px; padding: 16px; border: 1px solid var(--navy-line); box-shadow: 0 24px 44px -12px rgba(8,23,41,.6); }
  .cal-nav { padding: 5px 8px; border-radius: 8px; border: 1px solid var(--navy-line); background: var(--navy-2); color: #fff; cursor: pointer; display: flex; align-items: center; }
  .cal-grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; }
  .cal-day { height: 40px; border-radius: 8px; cursor: pointer; color: #fff; display: flex; flex-direction: column; align-items: center; justify-content: center; padding: 2px; background: transparent; border: 1px solid var(--navy-2); }

  .toast { position: fixed; right: 24px; bottom: 24px; z-index: 200; padding: 12px 18px; border-radius: 10px; font-size: 13px; font-weight: 600; color: #fff; }
  .toast.error { background: var(--red); }
  .toast.ok { background: #15803D; }
  .new-version { position: fixed; left: 50%; bottom: 24px; transform: translateX(-50%); z-index: 190; display: flex; align-items: center; gap: 14px; max-width: calc(100vw - 32px); padding: 10px 10px 10px 18px; border-radius: 14px; background: #0F2547; color: #fff; font-size: 13.5px; font-weight: 600; box-shadow: 0 18px 40px -16px rgba(10,24,48,.7); }
  .new-version button { font: inherit; font-weight: 700; cursor: pointer; border: 0; border-radius: 10px; padding: 8px 16px; background: #fff; color: #0F2547; }

  .login-wrap { min-height: 100vh; width: 100%; display: flex; }
  .login-brand { flex: 1.1; background: linear-gradient(145deg, var(--navy) 0%, #1B3A68 100%); color: #fff; padding: 56px 64px; display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start; text-align: left; }
  .login-brand-center { max-width: 480px; text-align: left; }
  .login-brand li { margin-bottom: 14px; font-size: 14.5px; color: #D4DFEF; list-style: none; display: flex; gap: 10px; align-items: center; }
  .login-form-col { flex: 1; display: flex; align-items: center; justify-content: center; padding: 32px; background: var(--bg); }
  .login-card { width: 100%; max-width: 420px; background: #fff; border: 1px solid var(--border); border-radius: 16px; padding: 36px 32px; box-shadow: var(--shadow); text-align: left; }
  .input-icon { position: relative; }
  .input-icon > svg { position: absolute; left: 14px; top: 50%; transform: translateY(-50%); color: var(--muted); }
  .input-icon .input { padding: 12px 42px 12px 42px; }
  .eye-btn { position: absolute; right: 12px; top: 50%; transform: translateY(-50%); background: none; border: none; color: var(--muted); cursor: pointer; display: flex; }
  .alert-err { display: flex; align-items: center; gap: 8px; background: var(--red-soft); border: 1px solid #F5C2C2; color: var(--red); padding: 10px 14px; border-radius: 10px; font-size: 13px; margin-bottom: 16px; }

  /* Creative Studio Styles */
  .studio-stack { display: flex; flex-direction: column; gap: 20px; }
  .studio-panel { background: var(--surface); border: 1px solid var(--border); border-radius: var(--radius); box-shadow: var(--shadow); padding: 20px; }
  .studio-progress-top { display: flex; justify-content: space-between; align-items: center; gap: 16px; flex-wrap: wrap; }
  .studio-chips-4 { display: grid; grid-template-columns: repeat(auto-fit, minmax(160px, 1fr)); gap: 10px; }
  .studio-chip-btn { padding: 10px 12px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); color: var(--text-strong); display: flex; align-items: center; justify-content: space-between; gap: 8px; cursor: pointer; font-size: 12px; font-weight: 700; }
  .studio-chip-btn.active { border-color: var(--primary); background: var(--primary-soft); color: var(--primary); }
  .studio-task-card { padding: 14px 16px; border-radius: 12px; border: 1px solid var(--border); border-left: 4px solid var(--amber); background: var(--surface); margin-bottom: 10px; }
  .studio-task-card.done { border-left-color: var(--green); background: #F7FCF9; }
  .studio-task-card.not-done { border-left-color: var(--red); }
  .studio-task-card.week { border-left-color: var(--purple); }
  .studio-script-box { margin-top: 10px; padding: 12px; border-radius: 10px; background: var(--surface-2); border: 1px solid var(--border); }
  .studio-script-pre { margin: 8px 0 0; white-space: pre-wrap; font-family: inherit; font-size: 12.5px; color: var(--text-strong); line-height: 1.6; }
  .studio-files-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 14px; }
  .studio-file-card { padding: 16px; border-radius: 12px; border: 1px solid var(--border); background: var(--surface-2); display: flex; flex-direction: column; justify-content: space-between; gap: 12px; }
  .studio-modal-backdrop { position: fixed; inset: 0; z-index: 120; background: rgba(15, 23, 42, 0.6); display: flex; align-items: center; justify-content: center; padding: 16px; overflow-y: auto; }
  .studio-modal { width: 100%; max-width: 600px; max-height: 90vh; overflow-y: auto; background: var(--surface); border: 1px solid var(--border); border-radius: 16px; padding: 22px; box-shadow: 0 24px 50px rgba(0, 0, 0, 0.25); }
  .preset-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 8px; margin-top: 8px; }
  .preset-btn { padding: 10px; border-radius: 10px; border: 1px solid var(--border-strong); background: var(--surface-2); text-align: left; cursor: pointer; }
  .preset-btn:hover { border-color: var(--primary); background: var(--primary-soft); }

  @media (max-width: 1100px) { .grid-main { grid-template-columns: 1fr; } }
  @media (max-width: 900px) {
    .app-shell { flex-direction: column; }
    .sidebar { width: 100%; height: auto; max-height: 360px; position: relative; }
    .topbar, .content { padding-left: 16px; padding-right: 16px; }
    .login-brand { display: none; }
    .hbar-row { grid-template-columns: 110px 1fr 70px; }
    .hero { padding: 22px; }
  }
`;

// =========================================================================
// REUSABLE UI COMPONENTS
// =========================================================================
const Card = ({ children, style, className = '' }) => (
  <div className={`card ${className}`} style={style}>{children}</div>
);

const CardHeader = ({ title, subtitle, icon: Icon, right }) => (
  <div className="card-head">
    <div>
      <div className="card-title">{title}</div>
      {subtitle && <div className="card-sub">{subtitle}</div>}
    </div>
    {right || (Icon && <Icon size={19} color="#1D4ED8" />)}
  </div>
);

const PageHeader = ({ icon: Icon, title, subtitle, right }) => (
  <div className="page-header" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
    <div style={{ display: 'flex', alignItems: 'center', gap: 14 }}>
      <div className="page-icon"><Icon size={22} /></div>
      <div>
        <h2 className="page-title">{title}</h2>
        <p className="page-sub">{subtitle}</p>
      </div>
    </div>
    {right}
  </div>
);

const StatCard = ({ label, value, sub, subHighlight, icon: Icon, tone = 'blue' }) => (
  <div className={`stat tone-${tone}`}>
    <div>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {sub && <div className={`stat-sub ${subHighlight ? 'hl' : ''}`}>{sub}</div>}
    </div>
    {Icon && <div className="stat-icon"><Icon size={20} /></div>}
  </div>
);

const Ring = ({ value = 0, size = 84, stroke = 9, color = '#1D4ED8', track = '#E8EDF4', text, textSize }) => {
  const r = (size - stroke) / 2;
  const c = 2 * Math.PI * r;
  const pct = Math.max(0, Math.min(100, value));
  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} style={{ flexShrink: 0 }}>
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
      <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke} strokeLinecap="round"
        strokeDasharray={`${(pct / 100) * c} ${c}`} transform={`rotate(-90 ${size / 2} ${size / 2})`} />
      <text x="50%" y="50%" dominantBaseline="central" textAnchor="middle" fontSize={textSize || size * 0.24}
        fontWeight="800" fill="#0F172A" fontFamily="Inter, sans-serif">
        {text ?? `${Math.round(pct)}%`}
      </text>
    </svg>
  );
};

const RingStat = ({ label, value, sub, pct, color, icon: Icon }) => (
  <div className="kpi-ring">
    <div style={{ minWidth: 0 }}>
      <div className="stat-label" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
        {Icon && <Icon size={14} />} {label}
      </div>
      <div className="stat-value">{value}</div>
      {sub && <div className="stat-sub">{sub}</div>}
    </div>
    <Ring value={pct} color={color} size={78} stroke={9} />
  </div>
);

const Field = ({ label, children }) => (
  <label className="field"><span>{label}</span>{children}</label>
);

const TaskActions = ({ task, onStatus, onDelete, canDelete }) => {
  const done = isDoneStatus(task.status);
  return (
    <div style={{ display: 'inline-flex', gap: 8, alignItems: 'center' }}>
      <button className={`btn btn-sm btn-done ${done ? 'on' : ''}`} onClick={() => onStatus(task, 'Done')}>✓ Done</button>
      <button className={`btn btn-sm btn-pending ${task.status === 'Pending' ? 'on' : ''}`} onClick={() => onStatus(task, 'Pending')}>⏳ Pending</button>
      {canDelete && (
        <button className="btn-icon-del" title="ডিলিট করুন" onClick={() => onDelete(task.id)}><Trash2 size={14} /></button>
      )}
    </div>
  );
};

// =========================================================================
// MAIN APP
// =========================================================================
export default function App() {
  const todayStr = localDateStr();
  const todayObj = new Date();

  const [currentUser, setCurrentUser] = useState(null);
  const [activeDeptId, setActiveDeptId] = useState('dashboard');
  // The open page is kept for this browser tab, so a refresh stays on it
  const navSaved = (() => { try { return JSON.parse(sessionStorage.getItem('swerp_nav') || 'null') || {}; } catch (e) { return {}; } })();
  const [whView, setWhView] = useState(navSaved.wh === 'report' ? 'report' : 'stock'); // the warehouse has two pages: stock and report
  const [repView, setRepView] = useState(REPORT_VIEWS.some(v => v[0] === navSaved.rep) ? navSaved.rep : 'overview'); // and the report has four
  const [usernameInput, setUsernameInput] = useState('');
  const [passwordInput, setPasswordInput] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginError, setLoginError] = useState('');

  const [tasks, setTasks] = useState([]);
  const [factoryList, setFactoryList] = useState([]);
  const [fabricList, setFabricList] = useState([]);
  const [ordersList, setOrdersList] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [filterStatus, setFilterStatus] = useState('ALL');
  const [filterDept, setFilterDept] = useState('ALL');
  const [notice, setNotice] = useState(null);
  // A page left open all day keeps running the old program after an update, so say when there is a new one
  const [newVersion, setNewVersion] = useState(false);
  useEffect(() => {
    const own = document.querySelector('script[type="module"][src*="/assets/index-"]')?.getAttribute('src');
    if (!own) return undefined; // development server
    const check = async () => {
      if (document.hidden) return;
      try {
        const html = await (await fetch('/', { cache: 'no-store' })).text();
        const now = html.match(/\/assets\/index-[\w-]+\.js/)?.[0];
        if (now && now !== own) setNewVersion(true);
      } catch { /* offline: try again later */ }
    };
    const timer = setInterval(check, 120000);
    document.addEventListener('visibilitychange', check);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', check); };
  }, []);

  const [selectedHistoryDate, setSelectedHistoryDate] = useState(todayStr);
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  const [calViewYear, setCalViewYear] = useState(todayObj.getFullYear());
  const [calViewMonth, setCalViewMonth] = useState(todayObj.getMonth());

  const [attSubTab, setAttSubTab] = useState('head_office');
  const [headOfficeRoster, setHeadOfficeRoster] = useState(DEFAULT_HEAD_OFFICE_ROSTER);
  const [afternoonRoster, setAfternoonRoster] = useState(DEFAULT_AFTERNOON_ROSTER);
  const [factoryAttRoster, setFactoryAttRoster] = useState(DEFAULT_FACTORY_ATTENDANCE);
  const [newEmpDept, setNewEmpDept] = useState('Head Office');
  const [newEmpName, setNewEmpName] = useState('');
  const [newEmpShift, setNewEmpShift] = useState('10:00');

  const [customOptions, setCustomOptions] = useState({
    gmAreas: INITIAL_GM_AREAS,
    salesAreas: INITIAL_SALES_AREAS,
    dmAreas: INITIAL_DM_AREAS,
    ccAreas: INITIAL_CC_COORD_AREAS,
    ccLeaderAreas: INITIAL_CC_LEADER_AREAS,
    receptionAreas: INITIAL_RECEPTION_AREAS,
    accountsAreas: INITIAL_ACCOUNTS_AREAS,
    swaponCats: INITIAL_SWAPON_FACTORY_CATS,
    stoneRoseCats: INITIAL_STONE_ROSE_CATS,
    statuses: ['Pending', 'In Progress', 'Completed', 'Done', 'Delayed', 'Need Approval']
  });
  const [newOptionText, setNewOptionText] = useState('');
  const [entryAmount, setEntryAmount] = useState('');

  const [selectedArea, setSelectedArea] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [taskStatus, setTaskStatus] = useState('Pending');
  const [priority, setPriority] = useState('Normal');
  const [assignToRole, setAssignToRole] = useState('creative_it');

  // Creative IT Studio State
  const [studioRoleFilter, setStudioRoleFilter] = useState('all');
  const [studioTasks, setStudioTasks] = useState(INITIAL_STUDIO_TASKS);
  const [studioFiles, setStudioFiles] = useState(INITIAL_STUDIO_FILES);
  const [taskSectionTab, setTaskSectionTab] = useState('pending');
  const [fileSectionTab, setFileSectionTab] = useState('pending');
  const [statusColorFilter, setStatusColorFilter] = useState('all');
  const [fileSearch, setFileSearch] = useState('');
  const [fileTypeFilter, setFileTypeFilter] = useState('all');
  const [expandedScripts, setExpandedScripts] = useState({});
  const [copiedTaskId, setCopiedTaskId] = useState(null);

  const [showAddTaskModal, setShowAddTaskModal] = useState(false);
  const [newStudioTitle, setNewStudioTitle] = useState('');
  const [newStudioAssignee, setNewStudioAssignee] = useState('video_editor');
  const [newStudioCategory, setNewStudioCategory] = useState('today');
  const [newStudioDepartment, setNewStudioDepartment] = useState('video');
  const [newStudioDueDate, setNewStudioDueDate] = useState('');
  const [newReferenceVideoUrl, setNewReferenceVideoUrl] = useState('');
  const [newScriptText, setNewScriptText] = useState('');
  const [newStudioNotes, setNewStudioNotes] = useState('');
  const [newLocation, setNewLocation] = useState('');
  const [newIsUrgent, setNewIsUrgent] = useState(false);
  const [editingStudioTask, setEditingStudioTask] = useState(null);

  const [showAddFileModal, setShowAddFileModal] = useState(false);
  const [newFileTitle, setNewFileTitle] = useState('');
  const [newFileName, setNewFileName] = useState('');
  const [newFileType, setNewFileType] = useState('video');
  const [newFileFormat, setNewFileFormat] = useState('MP4 (4K 60fps)');
  const [newFileSize, setNewFileSize] = useState('');
  const [newDriveUrl, setNewDriveUrl] = useState('');
  const [newFileNotes, setNewFileNotes] = useState('');
  const [editingStudioFile, setEditingStudioFile] = useState(null);

  // Digital Marketing
  const [dmForm, setDmForm] = useState({
    taskName: INITIAL_DM_AREAS[0], assignedPerson: '', target: '', deadline: todayStr,
    priority: 'High', progressStatus: 'In Progress', performanceResult: ''
  });

  // Factory Production
  const [factoryBrand, setFactoryBrand] = useState("Swapon's World");
  const [factoryCat, setFactoryCat] = useState(INITIAL_SWAPON_FACTORY_CATS[0]);
  const [factoryQty, setFactoryQty] = useState('');
  const [factoryMonth, setFactoryMonth] = useState(localDateStr().slice(0, 7));

  // Fabric Stock
  const [fabricForm, setFabricForm] = useState({
    product_category: 'Panjabi', fabric_name: '', fabric_color: '', fabric_design: '',
    total_quantity: '', unit_price: '', used_quantity: '', shortage_quantity: '0'
  });
  const [selectedFabricIds, setSelectedFabricIds] = useState([]);

  // Orders
  const [orderForm, setOrderForm] = useState({
    customer_name: '', phone: '', address: '', product: '', qty: '1',
    amount: '', courier: 'Pathao', source: 'Facebook', tracking_id: ''
  });

  const notify = (text, type = 'error') => setNotice({ text, type });

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 3200);
    return () => clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    setSelectedArea('');
    setNewTaskTitle('');
    setNewOptionText('');
    setEntryAmount('');
    setSearchQuery('');
    setFilterStatus('ALL');
    setFilterDept('ALL');
    setIsCalendarOpen(false);
    setSelectedFabricIds([]);
  }, [activeDeptId]);

  useEffect(() => { setSelectedFabricIds([]); }, [selectedHistoryDate]);

  useEffect(() => {
    const savedSt = localStorage.getItem('swapons_world_studio_tasks');
    if (savedSt) {
      try { setStudioTasks(JSON.parse(savedSt)); } catch (e) {}
    }
    const savedSf = localStorage.getItem('swapons_world_studio_files');
    if (savedSf) {
      try { setStudioFiles(JSON.parse(savedSf)); } catch (e) {}
    }
  }, []);

  const persistStudioTasks = (next) => {
    setStudioTasks(next);
    localStorage.setItem('swapons_world_studio_tasks', JSON.stringify(next));
  };

  const persistStudioFiles = (next) => {
    setStudioFiles(next);
    localStorage.setItem('swapons_world_studio_files', JSON.stringify(next));
  };

  // =========================================================================
  // FETCH DATA FROM SUPABASE
  // =========================================================================
  // Supabase returns max 1000 rows per request — read every page
  const fetchAllRows = async (table, orderCol) => {
    const out = [];
    for (let from = 0; from < 50000; from += 1000) {
      let q = supabase.from(table).select('*');
      // Call-center reports are large, encrypted rows read only by /callcenter — skip them here.
      // Warehouse entries grow by hundreds a day, so fetchStockRows reads those separately.
      if (table === 'tasks') q = q.or('role.is.null,and(role.neq.rec:cc_day,role.not.like.rec:wh_*,role.not.like.cx:*)'); // cx: courier parcels, read through /api/courier
      const { data, error } = await q.order(orderCol, { ascending: false }).range(from, from + 999);
      if (error) { if (from === 0) return null; break; }
      out.push(...data);
      if (data.length < 1000) break;
    }
    return out;
  };

  // Warehouse stock entries: the 20-second refresh asks only for new rows. Edited and deleted
  // ones are picked up by reading everything again: every minute, or every 5 once the list is long.
  const stockRows = useRef({ max: 0, polls: 0, count: 0 });
  const fetchStockRows = async (silent) => {
    const c = stockRows.current;
    const full = !silent || !c.max || (c.polls += 1) % (c.count < 3000 ? 3 : 15) === 0;
    const out = [];
    let after = full ? 0 : c.max;
    for (;;) {
      const { data, error } = await supabase.from('tasks').select('*').like('role', 'rec:wh_%').gt('id', after).order('id', { ascending: true }).limit(1000);
      if (error) return null; // a half-read list would show wrong stock
      out.push(...data);
      if (data.length < 1000) break;
      after = data[data.length - 1].id;
    }
    if (full) c.count = out.length;
    return { full, rows: out };
  };

  const fetchAllData = async (silent = false) => {
    if (!silent) setLoading(true);
    try {
      const [taskData, stockData, prodData, fabData] = await Promise.all([
        fetchAllRows('tasks', 'id'),
        fetchStockRows(silent),
        fetchAllRows('factory_production', 'created_at'),
        fetchAllRows('fabric_stock', 'created_at'),
      ]);
      const isStock = (t) => typeof t.role === 'string' && t.role.startsWith('rec:wh_');
      if (stockData) stockRows.current.max = stockData.rows.reduce((m, r) => Math.max(m, r.id), stockData.full ? 0 : stockRows.current.max);
      setTasks(prev => {
        const others = taskData || prev.filter(t => !isStock(t));
        const had = prev.filter(isStock);
        const fresh = stockData ? stockData.rows : [];
        const ids = new Set(fresh.map(r => r.id));
        const stock = !stockData ? had : stockData.full ? fresh : [...fresh, ...had.filter(r => !ids.has(r.id))];
        return [...others, ...stock].sort((a, b) => b.id - a.id);
      });
      if (prodData) setFactoryList(prodData);
      if (fabData) setFabricList(fabData);
      if (!silent) {
        const { data: ordData } = await supabase.from('orders').select('*').order('created_at', { ascending: false });
        if (ordData) setOrdersList(ordData);
      }
    } catch (err) {
      console.error('Fetch error:', err);
      if (!silent) notify('ডেটা লোড করা যায়নি। ইন্টারনেট সংযোগ চেক করুন।');
    }
    if (!silent) setLoading(false);
  };

  // =========================================================================
  // GENERIC RECORD STORE — rows in `tasks` with role "rec:<collection>" and JSON in title.
  // Lets every department save new kinds of data without changing the database.
  // =========================================================================
  const records = useMemo(() => tasks.filter(t => isRecordRole(t.role)).map(t => {
    let d = {};
    try { d = JSON.parse(t.title); } catch (e) { d = {}; }
    return { ...d, _id: t.id, _col: t.role.slice(4), _created: t.created_at };
  }), [tasks]);
  const recordsByCol = useMemo(() => {
    const m = {};
    records.forEach(r => { (m[r._col] = m[r._col] || []).push(r); });
    return m;
  }, [records]);
  const getRecords = (col) => recordsByCol[col] || [];
  const stripMeta = (data) => {
    const o = {};
    Object.keys(data || {}).forEach(k => { if (!k.startsWith('_')) o[k] = data[k]; });
    return o;
  };
  const addRecord = async (col, data) => {
    const { data: rows, error } = await supabase.from('tasks')
      .insert([{ role: `rec:${col}`, title: JSON.stringify(stripMeta(data)), time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }), status: 'rec' }])
      .select();
    if (!error && rows) { setTasks(prev => [rows[0], ...prev]); return rows[0]; }
    notify('সেভ হয়নি! ইন্টারনেট চেক করে আবার চেষ্টা করুন।');
    return null;
  };
  const updateRecord = async (id, patch) => {
    const cur = records.find(r => r._id === id);
    const next = JSON.stringify({ ...stripMeta(cur), ...stripMeta(patch) });
    const { error } = await supabase.from('tasks').update({ title: next }).eq('id', id);
    if (!error) { setTasks(prev => prev.map(t => (t.id === id ? { ...t, title: next } : t))); return true; }
    notify('আপডেট হয়নি!');
    return false;
  };
  const deleteRecord = async (id, skipConfirm = false) => {
    if (!skipConfirm && !window.confirm('এই রেকর্ডটি ডিলিট করতে চান?')) return false;
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    if (!error) { setTasks(prev => prev.filter(t => t.id !== id)); return true; }
    notify('ডিলিট করা যায়নি!');
    return false;
  };
  const getConfig = (key, def) => {
    const r = getRecords('config').filter(c => c.key === key).sort((a, b) => b._id - a._id)[0];
    return r && r.value !== undefined ? r.value : def;
  };
  const setConfig = async (key, value) => {
    const r = getRecords('config').filter(c => c.key === key).sort((a, b) => b._id - a._id)[0];
    const ok = r ? await updateRecord(r._id, { key, value }) : !!(await addRecord('config', { key, value }));
    if (ok) notify('সেটিং সেভ হয়েছে ✓', 'ok');
    return ok;
  };

  useEffect(() => {
    if (currentUser) {
      fetchAllData();
      let saved = null;
      try { saved = JSON.parse(sessionStorage.getItem('swerp_nav') || 'null'); } catch (e) { saved = null; }
      setActiveDeptId(saved && saved.u === currentUser.id && saved.dept ? saved.dept : currentUser.id);
    }
    // eslint-disable-next-line
  }, [currentUser]);
  useEffect(() => {
    if (!currentUser) return;
    try { sessionStorage.setItem('swerp_nav', JSON.stringify({ u: currentUser.id, dept: activeDeptId, wh: whView, rep: repView })); } catch (e) { /* ignore */ }
  }, [currentUser, activeDeptId, whView, repView]);

  useEffect(() => {
    const targetDate = selectedHistoryDate || todayStr;
    const savedAtt = tasks.find(
      t => t.role === 'attendance_sheet' && t.title.startsWith(`[${targetDate}] [ATTENDANCE_DATA]`)
    );
    if (savedAtt) {
      try {
        const jsonPart = savedAtt.title.replace(`[${targetDate}] [ATTENDANCE_DATA] `, '');
        const parsed = JSON.parse(jsonPart);
        if (parsed.headOffice) setHeadOfficeRoster(parsed.headOffice);
        if (parsed.afternoon) setAfternoonRoster(parsed.afternoon);
        if (parsed.factory) setFactoryAttRoster(parsed.factory);
      } catch (e) {
        console.error('Attendance parse error:', e);
      }
    } else {
      setHeadOfficeRoster(getConfig('roster_ho', DEFAULT_HEAD_OFFICE_ROSTER));
      setAfternoonRoster(getConfig('roster_af', DEFAULT_AFTERNOON_ROSTER));
      setFactoryAttRoster(getConfig('roster_factory', DEFAULT_FACTORY_ATTENDANCE));
    }
    // eslint-disable-next-line
  }, [selectedHistoryDate, tasks, todayStr]);

  const attendanceSaved = tasks.some(
    t => t.role === 'attendance_sheet' && t.title.startsWith(`[${selectedHistoryDate || todayStr}] [ATTENDANCE_DATA]`)
  );

  // =========================================================================
  // NOTIFICATIONS — tasks sent to my department by someone else
  // =========================================================================
  const [bellOpen, setBellOpen] = useState(false);
  const [bellTab, setBellTab] = useState('in');
  const [seenLocal, setSeenLocal] = useState([]);
  const [alertList, setAlertList] = useState([]);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const knownIncoming = useRef(null);
  const knownDone = useRef(null);
  useEffect(() => {
    if (!currentUser) return;
    try { setSeenLocal(JSON.parse(localStorage.getItem(`swerp_seen_${currentUser.id}`) || '[]')); } catch (e) { setSeenLocal([]); }
    knownIncoming.current = null;
    knownDone.current = null;
    const iv = setInterval(() => { if (!document.hidden) fetchAllData(true); }, 20000);
    const onVis = () => { if (!document.hidden) fetchAllData(true); };
    document.addEventListener('visibilitychange', onVis);
    const onKey = (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); setPaletteOpen(p => !p); } };
    window.addEventListener('keydown', onKey);
    return () => { clearInterval(iv); document.removeEventListener('visibilitychange', onVis); window.removeEventListener('keydown', onKey); };
    // eslint-disable-next-line
  }, [currentUser]);

  // Seen receipts are stored in the database (task_seen), so the sender can see "দেখেছে"
  const seenMap = useMemo(() => {
    const m = {};
    (recordsByCol.task_seen || []).forEach(r => { if (!m[r.taskId]) m[r.taskId] = {}; m[r.taskId][r.by] = r.at; });
    return m;
  }, [recordsByCol]);
  const seenIds = useMemo(() => {
    if (!currentUser) return [];
    const fromDb = Object.keys(seenMap).filter(k => seenMap[k][currentUser.id]).map(Number);
    return [...new Set([...seenLocal, ...fromDb])];
  }, [seenLocal, seenMap, currentUser]);
  const incoming = currentUser
    ? tasks.filter(t => !isRecordRole(t.role) && t.role === currentUser.id && /\[FROM:/.test(t.title || '')).map(parseTask)
      .filter(t => t.from !== currentUser.id).sort((a, b) => b.id - a.id)
    : [];
  const unseen = incoming.filter(t => !seenIds.includes(t.id));
  // Updates for the sender: tasks I sent that are now done
  const doneKey = (id) => -id; // stored as negative ids in the same "seen" list
  const updates = currentUser
    ? tasks.filter(t => !isRecordRole(t.role) && /\[FROM:/.test(t.title || '')).map(parseTask)
      .filter(t => t.from === currentUser.id && t.role !== currentUser.id && isDoneStatus(t.status)).sort((a, b) => b.id - a.id)
    : [];
  const unseenUpdates = updates.filter(t => !seenLocal.includes(doneKey(t.id)));
  const bellCount = unseen.length + unseenUpdates.length;

  const playChime = () => {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      const ctx = new Ctx();
      [[880, 0], [1320, 0.16]].forEach(([f, at]) => {
        const o = ctx.createOscillator(); const g = ctx.createGain();
        o.type = 'sine'; o.frequency.value = f; o.connect(g); g.connect(ctx.destination);
        g.gain.setValueAtTime(0.0001, ctx.currentTime + at);
        g.gain.exponentialRampToValueAtTime(0.25, ctx.currentTime + at + 0.02);
        g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + at + 0.45);
        o.start(ctx.currentTime + at); o.stop(ctx.currentTime + at + 0.5);
      });
    } catch (e) { /* sound is optional */ }
  };

  useEffect(() => {
    if (!currentUser || !tasks.length) return;
    const ids = incoming.map(t => t.id);
    if (knownIncoming.current) {
      const fresh = incoming.filter(t => !knownIncoming.current.includes(t.id));
      if (fresh.length) {
        setAlertList(fresh);
        playChime();
        try { if (window.Notification && Notification.permission === 'granted') new Notification("Swapon's World ERP — নতুন কাজ", { body: fresh[0].text }); } catch (e) { /* ignore */ }
      }
    } else if (unseen.length) {
      setAlertList(unseen); // show pending tasks right after login
    }
    knownIncoming.current = ids;
    const doneIds = updates.map(t => t.id);
    if (knownDone.current) {
      const freshDone = updates.filter(t => !knownDone.current.includes(t.id));
      if (freshDone.length) { notify(`✅ ${USERS.find(u => u.id === freshDone[0].role)?.name || ''} কাজ সম্পন্ন করেছে: ${freshDone[0].text.slice(0, 50)}`, 'ok'); playChime(); }
    }
    knownDone.current = doneIds;
    // eslint-disable-next-line
  }, [tasks, currentUser]);

  useEffect(() => {
    document.title = bellCount ? `(${bellCount}) Swapon's World ERP` : "Swapon's World ERP";
  }, [bellCount]);

  const markSeen = async (ids) => {
    if (!currentUser || !ids.length) return;
    const next = [...new Set([...seenLocal, ...ids])];
    setSeenLocal(next);
    localStorage.setItem(`swerp_seen_${currentUser.id}`, JSON.stringify(next));
    const at = new Date().toISOString();
    const rows = ids.filter(id => id > 0 && !(seenMap[id] && seenMap[id][currentUser.id]))
      .map(id => ({ role: 'rec:task_seen', title: JSON.stringify({ taskId: id, by: currentUser.id, at }), time: nowHMStr(), status: 'rec' }));
    if (rows.length) {
      const { data } = await supabase.from('tasks').insert(rows).select();
      if (data) setTasks(prev => [...data, ...prev]);
    }
  };
  const markAllSeen = () => markSeen([...incoming.map(t => t.id), ...updates.map(t => doneKey(t.id))]);
  const openTaskFromAlert = (list) => {
    markSeen(list.map(t => t.id));
    setAlertList([]);
    setBellOpen(false);
    setActiveDeptId(currentUser.id);
  };

  // =========================================================================
  // DATE HELPERS
  // =========================================================================
  const getTaskDate = (task) => {
    const match = task.title?.match(/(\d{4}-\d{2}-\d{2})/);
    if (match) return match[1];
    if (task.created_at) return dateOfISO(task.created_at);
    return todayStr;
  };

  const matchesSelectedDate = (recordDate) => !selectedHistoryDate || recordDate === selectedHistoryDate;

  const regularTasks = tasks.filter(t => t.role !== 'attendance_sheet' && !isRecordRole(t.role));

  const getEntryCountForDate = (dateStr) => {
    if (activeDeptId === 'factory') return factoryList.filter(f => f.production_date === dateStr).length;
    if (activeDeptId === 'fabric_stock') return fabricList.filter(f => dateOfISO(f.created_at) === dateStr).length;
    if (activeDeptId === 'orders') return ordersList.filter(o => o.order_date === dateStr).length;
    if (activeDeptId === 'dashboard') {
      return regularTasks.filter(t => getTaskDate(t) === dateStr).length +
        factoryList.filter(f => f.production_date === dateStr).length;
    }
    if (activeDeptId === 'admin') {
      const hasAtt = tasks.some(t => t.role === 'attendance_sheet' && getTaskDate(t) === dateStr) ? 1 : 0;
      return regularTasks.filter(t => t.role === 'admin' && getTaskDate(t) === dateStr).length + hasAtt;
    }
    return regularTasks.filter(t => t.role === activeDeptId && getTaskDate(t) === dateStr).length;
  };

  // =========================================================================
  // SAVE ATTENDANCE REPORT TO SUPABASE
  // =========================================================================
  const handleSaveAttendanceSheet = async () => {
    const targetDate = selectedHistoryDate || todayStr;
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const payloadJson = JSON.stringify({
      headOffice: headOfficeRoster,
      afternoon: afternoonRoster,
      factory: factoryAttRoster
    });
    const stampedTitle = `[${targetDate}] [ATTENDANCE_DATA] ${payloadJson}`;

    const existing = tasks.find(
      t => t.role === 'attendance_sheet' && t.title.startsWith(`[${targetDate}] [ATTENDANCE_DATA]`)
    );

    if (existing) {
      const { error } = await supabase
        .from('tasks')
        .update({ title: stampedTitle, time: currentTime, status: 'Completed' })
        .eq('id', existing.id);
      if (!error) {
        setTasks(prev => prev.map(t => (t.id === existing.id ? { ...t, title: stampedTitle, time: currentTime } : t)));
        notify(`${targetDate} তারিখের হাজিরা রিপোর্ট আপডেট হয়েছে ✓`, 'ok');
      } else {
        notify('হাজিরা আপডেট হয়নি!');
      }
    } else {
      const { data, error } = await supabase
        .from('tasks')
        .insert([{ role: 'attendance_sheet', title: stampedTitle, time: currentTime, status: 'Completed' }])
        .select();
      if (!error && data) {
        setTasks(prev => [data[0], ...prev]);
        notify(`${targetDate} তারিখের হাজিরা রিপোর্ট সেভ হয়েছে ✓`, 'ok');
      } else {
        notify('হাজিরা সেভ হয়নি!');
      }
    }
  };

  // =========================================================================
  // LOGIN & CRUD HANDLERS
  // =========================================================================
  // Current password hash of a department: the one saved in the database wins over the built-in one
  const currentHashOf = async (user) => {
    try {
      const { data, error } = await supabase.from('tasks').select('id,title').eq('role', 'rec:config').like('title', `%"key":"pw_${user.id}"%`).order('id', { ascending: false }).limit(1);
      if (!error && data && data[0]) {
        const v = JSON.parse(data[0].title)?.value;
        if (typeof v === 'string' && v.length === 64) return v;
      }
    } catch (e) { /* fall back to built-in */ }
    return user.pwHash;
  };

  const startSession = (user, hash) => {
    try { localStorage.setItem(SESSION_KEY, JSON.stringify({ id: user.id, h: hash.slice(0, 16), exp: Date.now() + SESSION_HOURS * 3600e3 })); } catch (e) { /* ignore */ }
    setCurrentUser(user);
    setActiveDeptId(user.id);
  };

  const handleLogout = () => {
    try { localStorage.removeItem(SESSION_KEY); sessionStorage.removeItem('swerp_nav'); } catch (e) { /* ignore */ }
    setCurrentUser(null);
    setTasks([]);
    stockRows.current = { max: 0, polls: 0, count: 0 };
  };

  // Restore a session after page refresh (valid 12 hours, and only while the password is unchanged)
  useEffect(() => {
    let raw = null;
    try { raw = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { raw = null; }
    if (!raw || !raw.id || !raw.exp || raw.exp < Date.now()) { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } return; }
    const user = USERS.find(u => u.id === raw.id);
    if (!user) return;
    currentHashOf(user).then(h => {
      if (h.slice(0, 16) === raw.h) { setCurrentUser(user); setActiveDeptId(user.id); }
      else { try { localStorage.removeItem(SESSION_KEY); } catch (e) { /* ignore */ } }
    });
    // eslint-disable-next-line
  }, []);

  const loginFails = useRef({ count: 0, until: 0 });
  const handleLogin = async (e) => {
    e.preventDefault();
    const lock = loginFails.current;
    if (lock.until > Date.now()) {
      setLoginError(`অনেকবার ভুল পাসওয়ার্ড দেওয়া হয়েছে। ${Math.ceil((lock.until - Date.now()) / 1000)} সেকেন্ড পর আবার চেষ্টা করুন।`);
      return;
    }
    const user = USERS.find(u => u.username.toLowerCase() === usernameInput.trim().toLowerCase());
    const typed = user ? await hashPw(user.username, passwordInput) : '';
    const valid = user ? await currentHashOf(user) : null;
    if (user && typed === valid) {
      loginFails.current = { count: 0, until: 0 };
      startSession(user, valid);
      setLoginError('');
      setUsernameInput('');
      setPasswordInput('');
    } else {
      lock.count += 1;
      if (lock.count >= 5) { lock.until = Date.now() + 60e3; lock.count = 0; }
      setLoginError('ইউজারনেম অথবা পাসওয়ার্ড সঠিক নয়! আবার চেষ্টা করুন।');
    }
  };

  // Change password: anyone can change their own (needs the old one); the boss can reset any department
  const [pwOpen, setPwOpen] = useState(false);
  const [pwForm, setPwForm] = useState({ dept: '', old: '', next: '', again: '' });
  const [pwMsg, setPwMsg] = useState('');
  const savePassword = async (e) => {
    e.preventDefault();
    const isBossUser = currentUser.id === 'dashboard';
    const target = USERS.find(u => u.id === (isBossUser ? (pwForm.dept || currentUser.id) : currentUser.id));
    if (pwForm.next.length < 6) { setPwMsg('নতুন পাসওয়ার্ড কমপক্ষে ৬ অক্ষরের হতে হবে।'); return; }
    if (pwForm.next !== pwForm.again) { setPwMsg('দুইবার দেওয়া নতুন পাসওয়ার্ড মিলছে না।'); return; }
    if (!isBossUser || target.id === currentUser.id) {
      const ok = (await hashPw(currentUser.username, pwForm.old)) === (await currentHashOf(currentUser));
      if (!ok) { setPwMsg('বর্তমান পাসওয়ার্ড সঠিক নয়।'); return; }
    }
    const h = await hashPw(target.username, pwForm.next);
    const saved = await setConfig(`pw_${target.id}`, h);
    if (!saved) { setPwMsg('সেভ করা যায়নি, ইন্টারনেট দেখে আবার চেষ্টা করুন।'); return; }
    if (target.id === currentUser.id) startSession(currentUser, h);
    setPwOpen(false);
    setPwForm({ dept: '', old: '', next: '', again: '' });
    setPwMsg('');
    notify(`${target.name} — পাসওয়ার্ড বদলানো হয়েছে ✓`, 'ok');
  };

  const handleAddCustomOption = (key) => {
    if (!newOptionText.trim()) return;
    const trimmed = newOptionText.trim();
    setCustomOptions(prev => ({ ...prev, [key]: [...prev[key], trimmed] }));
    if (key !== 'statuses') setSelectedArea(trimmed);
    setNewOptionText('');
  };

  const insertTaskToSupabase = async (roleId, titleString, statusVal = 'Pending', customDate = null) => {
    const targetDate = customDate || selectedHistoryDate || todayStr;
    const currentTime = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const stampedTitle = `[${targetDate}] ${titleString}`;
    const { data, error } = await supabase
      .from('tasks')
      .insert([{ role: roleId, title: stampedTitle, time: currentTime, status: statusVal }])
      .select();
    if (!error && data) {
      setTasks(prev => [data[0], ...prev]);
      return true;
    }
    notify('সেভ হয়নি! আবার চেষ্টা করুন।');
    return false;
  };

  const toggleTaskStatus = async (task, explicitStatus = null) => {
    const newStatus = explicitStatus || (isDoneStatus(task.status) ? 'Pending' : 'Done');
    const { error } = await supabase.from('tasks').update({ status: newStatus }).eq('id', task.id);
    if (!error) setTasks(prev => prev.map(t => (t.id === task.id ? { ...t, status: newStatus } : t)));
    else notify('স্ট্যাটাস আপডেট হয়নি!');
  };

  const deleteTask = async (id) => {
    if (!window.confirm('এই কাজটি স্থায়ীভাবে ডিলিট করতে চান?')) return;
    const { error } = await supabase.from('tasks').delete().eq('id', id);
    if (!error) setTasks(prev => prev.filter(t => t.id !== id));
    else notify('ডিলিট করা যায়নি!');
  };

  // Creative IT Studio helpers
  const applyStudioPreset = (presetType) => {
    if (presetType === 'reels') {
      setNewStudioTitle('নতুন ইনস্টাগ্রাম ও টিকটক রিলস এডিটিং (৯:১৬)');
      setNewStudioAssignee('video_editor');
      setNewStudioDepartment('video');
      setNewStudioCategory('today');
      setNewStudioDueDate('আজকের ভেতর (Today)');
      setNewIsUrgent(true);
      setNewReferenceVideoUrl('https://youtube.com/shorts/sample-reels-reference');
      setNewScriptText(`[হুক (০-৩ সেকেন্ড)]:
"আপনি কি জানেন আপনার বিজনেসের সেলস ৩০% কমে যেতে পারে মাত্র একটি ভুলের কারণে?"

[বডি (৩-২০ সেকেন্ড)]:
"স্বপনস ওয়ার্ল্ড এর প্রিমিয়াম ভিডিও প্রোডাকশন দিয়ে আপনার ব্র‍্যান্ডকে নিয়ে যান অনন্য উচ্চতায়।"

[কল টু অ্যাকশন (২০-৩০ সেকেন্ড)]:
"দেরি না করে আজই বায়োতে দেওয়া লিংকে ক্লিক করুন অথবা ইনবক্সে মেসেজ পাঠান!"`);
      setNewStudioNotes('প্রথম ৩ সেকেন্ডের হুক, দ্রুত ট্রানজিশন এবং ট্রেন্ডিং মিউজিক সিঙ্ক।');
    } else if (presetType === 'voiceover') {
      setNewStudioTitle('ভয়েসওভার ও সাউন্ড সিঙ্ক মাস্টার (Audio & Voiceover)');
      setNewStudioAssignee('video_editor');
      setNewStudioDepartment('video');
      setNewStudioCategory('today');
      setNewStudioDueDate('আজ রাত ৮:০০');
      setNewIsUrgent(true);
      setNewReferenceVideoUrl('https://drive.google.com/file/d/voiceover-audio-reference/view');
      setNewScriptText(`[ভয়েসওভার মাস্টার স্ক্রিপ্ট — স্বপনস ওয়ার্ল্ড ক্রিয়েটিভ স্টুডিও]:
"সঠিক পরিকল্পনাই একটি সফল ব্র্যান্ডের মূল ভিত্তি। প্রতিটি ভিজ্যুয়াল, প্রতিটি কালার টোন আর প্রতিটি কাট—আমরা সাজিয়ে তুলি আপনার স্বপ্নের মতো করে।"`);
      setNewStudioNotes('ভয়েসওভারের ব্যাকগ্রাউন্ড নয়েজ রিমুভ ও সাউন্ড লেভেল -14 LUFS নরম্যালাইজেশন।');
    } else if (presetType === 'youtube') {
      setNewStudioTitle('ইউটিউব ফুল ডকুমেন্টারি ভিডিও কাট ও কালার গ্রেড (১৬:৯)');
      setNewStudioAssignee('video_editor');
      setNewStudioDepartment('video');
      setNewStudioCategory('7days');
      setNewStudioDueDate('আগামী ৭ দিনের ভেতর (7 Days)');
      setNewIsUrgent(false);
      setNewReferenceVideoUrl('https://youtube.com/watch?v=sample-documentary-grade');
      setNewScriptText(`[ডকুমেন্টারি ভয়েসওভার পর্ব ০১]:
"ঢাকার বুকে ক্রিয়েটিভ ইন্ডাস্ট্রির নতুন বিপ্লব শুরু হয়েছিল এই স্টুডিও থেকেই..."`);
      setNewStudioNotes('১৬:৯ ফুল এইচডি/৪কে রেন্ডার, বি-রোল ফুটেজ সিঙ্ক এবং Rec.709 কালার গ্রেডিং।');
    } else if (presetType === 'banner') {
      setNewStudioTitle('সোশ্যাল মিডিয়া স্কয়ার পোস্ট ও ব্যানার ডিজাইন সেট');
      setNewStudioAssignee('designer');
      setNewStudioDepartment('design');
      setNewStudioCategory('today');
      setNewStudioDueDate('আজকের ভেতর (Today)');
      setNewIsUrgent(true);
      setNewReferenceVideoUrl('');
      setNewScriptText(`[ব্যানার টাইপোগ্রাফি ও কপি]:
"SUMMER DROP 2026 • FLAT 40% OFF"`);
      setNewStudioNotes('১০৮০x১০৮০ স্কয়ার পোস্ট ও স্টোরি সাইজ প্রস্তুত করুন।');
    } else if (presetType === 'shoot_outdoor') {
      setNewStudioTitle('নতুন প্রোডাক্ট ক্যাম্পেইন — আউটডোর শুট');
      setNewStudioAssignee('videographer');
      setNewStudioDepartment('shoot');
      setNewStudioCategory('today');
      setNewStudioDueDate('আজ দুপুর ২:৩০ PM');
      setNewIsUrgent(true);
      setNewLocation('ধানমন্ডি লেক ও আউটডোর স্পট');
      setNewReferenceVideoUrl('https://youtube.com/shorts/cinematic-outdoor-shoot');
      setNewScriptText(`[শুট শট-লিস্ট]:
১. মডেলের এন্ট্রি স্লো মোশন কাট (120fps)
২. প্রোডাক্টের ম্যাক্রো শট`);
      setNewStudioNotes('ন্যাচারাল গোল্ডেন আওয়ার লাইট ও ফুটেজ ড্রাইভে ব্যাকআপ দিন।');
    }
  };

  const handleCopyScriptText = (id, text) => {
    if (navigator?.clipboard?.writeText) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedTaskId(id);
    setTimeout(() => setCopiedTaskId(null), 1800);
  };

  const deleteFabricByIds = async (ids) => {
    if (!ids || ids.length === 0) return;
    if (!window.confirm(`${ids.length} টি স্টক এন্ট্রি স্থায়ীভাবে ডিলিট করতে চান?`)) return;
    const { error } = await supabase.from('fabric_stock').delete().in('id', ids);
    if (!error) {
      setFabricList(prev => prev.filter(f => !ids.includes(f.id)));
      setSelectedFabricIds(prev => prev.filter(id => !ids.includes(id)));
      notify('স্টক এন্ট্রি ডিলিট হয়েছে ✓', 'ok');
    } else {
      notify('ডিলিট করা যায়নি! (Supabase delete permission চেক করুন)');
    }
  };

  const toggleFabricSelect = (id) =>
    setSelectedFabricIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const deleteProduction = async (id) => {
    if (!window.confirm('এই প্রোডাকশন এন্ট্রি স্থায়ীভাবে ডিলিট করতে চান?')) return;
    const { error } = await supabase.from('factory_production').delete().eq('id', id);
    if (!error) setFactoryList(prev => prev.filter(f => f.id !== id));
    else notify('ডিলিট করা যায়নি!');
  };
  const addProduction = async (payload) => {
    const { data, error } = await supabase.from('factory_production').insert([payload]).select();
    if (!error && data) { setFactoryList(prev => [data[0], ...prev]); return true; }
    notify('প্রোডাকশন সেভ হয়নি!');
    return false;
  };
  const updateProduction = async (id, patch) => {
    const { error } = await supabase.from('factory_production').update(patch).eq('id', id);
    if (!error) { setFactoryList(prev => prev.map(f => (f.id === id ? { ...f, ...patch } : f))); notify('আপডেট হয়েছে ✓', 'ok'); return true; }
    notify('আপডেট হয়নি!');
    return false;
  };
  const addFabric = async (payload) => {
    const { data, error } = await supabase.from('fabric_stock').insert([payload]).select();
    if (!error && data) { setFabricList(prev => [data[0], ...prev]); return data[0]; }
    notify('স্টক সেভ হয়নি!');
    return null;
  };
  const updateFabric = async (id, patch) => {
    const { data, error } = await supabase.from('fabric_stock').update(patch).eq('id', id).select();
    if (!error) {
      setFabricList(prev => prev.map(f => (f.id === id ? (data && data[0]) || { ...f, ...patch } : f)));
      return true;
    }
    notify('আপডেট হয়নি!');
    return false;
  };
  const deleteFabric = async (id) => {
    if (!window.confirm('এই কাপড়ের লট স্থায়ীভাবে ডিলিট করতে চান?')) return;
    const { error } = await supabase.from('fabric_stock').delete().eq('id', id);
    if (!error) setFabricList(prev => prev.filter(f => f.id !== id));
    else notify('ডিলিট করা যায়নি!');
  };
  const assignTask = async ({ dept, person, prio, due, text }) => {
    const meta = `[FROM:${currentUser.id}]${due ? ` [DUE:${due}]` : ''}${person ? ` [TO:${person.replace(/[[\]]/g, '')}]` : ''} [${prio}]`;
    return insertTaskToSupabase(dept, `${meta} ${text}`, 'Pending', todayStr);
  };

  const addOrder = async (e) => {
    e.preventDefault();
    if (!orderForm.customer_name.trim() || !orderForm.phone.trim()) return;
    const payload = {
      order_date: selectedHistoryDate || todayStr,
      customer_name: orderForm.customer_name.trim(),
      phone: orderForm.phone.trim(),
      address: orderForm.address.trim(),
      product: orderForm.product.trim(),
      qty: num(orderForm.qty) || 1,
      amount: num(orderForm.amount),
      courier: orderForm.courier,
      tracking_id: orderForm.tracking_id.trim(),
      source: orderForm.source,
      status: 'Pending'
    };
    const { data, error } = await supabase.from('orders').insert([payload]).select();
    if (!error && data) {
      setOrdersList(prev => [data[0], ...prev]);
      setOrderForm({ ...orderForm, customer_name: '', phone: '', address: '', product: '', qty: '1', amount: '', tracking_id: '' });
      notify('অর্ডার সেভ হয়েছে ✓', 'ok');
    } else notify('অর্ডার সেভ হয়নি!');
  };

  const updateOrderStatus = async (order, status) => {
    const { error } = await supabase.from('orders').update({ status }).eq('id', order.id);
    if (!error) setOrdersList(prev => prev.map(o => (o.id === order.id ? { ...o, status } : o)));
    else notify('স্ট্যাটাস আপডেট হয়নি!');
  };

  const deleteOrder = async (id) => {
    if (!window.confirm('এই অর্ডারটি স্থায়ীভাবে ডিলিট করতে চান?')) return;
    const { error } = await supabase.from('orders').delete().eq('id', id);
    if (!error) setOrdersList(prev => prev.filter(o => o.id !== id));
    else notify('ডিলিট করা যায়নি!');
  };

  // =========================================================================
  // ATTENDANCE & ANALYTICS CALCULATIONS
  // =========================================================================
  const hoPresent = headOfficeRoster.filter(r => r.status === 'Present').length;
  const hoLate = headOfficeRoster.filter(r => r.status === 'Late').length;
  const hoAbsent = headOfficeRoster.filter(r => r.status === 'Absent').length;
  const hoOffLeave = headOfficeRoster.filter(r => r.status === 'Day Off' || r.status === 'Leave').length;

  const afPresent = afternoonRoster.filter(r => r.status === 'Present').length;
  const afLate = afternoonRoster.filter(r => r.status === 'Late').length;
  const afAbsent = afternoonRoster.filter(r => r.status === 'Absent').length;

  const facTotalSeats = factoryAttRoster.reduce((a, r) => a + num(r.total), 0);
  const facPresentCount = factoryAttRoster.reduce((a, r) => a + num(r.present), 0);
  const facAbsentCount = Math.max(0, facTotalSeats - facPresentCount);

  const renderCalendar = () => {
    const english = activeDeptId === 'warehouse'; // the warehouse page is in English
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const daysInMonth = new Date(calViewYear, calViewMonth + 1, 0).getDate();
    const firstDayIndex = new Date(calViewYear, calViewMonth, 1).getDay();

    const cells = [];
    for (let i = 0; i < firstDayIndex; i++) cells.push(null);
    for (let d = 1; d <= daysInMonth; d++) {
      cells.push(`${calViewYear}-${String(calViewMonth + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`);
    }
    const totalMonthEntries = cells.reduce((sum, ds) => (ds ? sum + getEntryCountForDate(ds) : sum), 0);

    return (
      <div className="cal-bar">
        <div className="cal-bar-inner">
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            <button type="button" className="btn btn-dark" onClick={() => setIsCalendarOpen(!isCalendarOpen)}>
              <CalendarIcon size={15} color="#7DD3FC" />
              {english ? (isCalendarOpen ? 'Close calendar ▲' : 'Calendar ▼') : isCalendarOpen ? 'ক্যালেন্ডার বন্ধ করুন ▲' : 'ক্যালেন্ডার ও মাসিক সামারি ▼'}
            </button>
            <div style={{ fontSize: 13, fontWeight: 600 }}>
              {english ? 'Date' : 'তারিখ'}: <span className="date-pill">{selectedHistoryDate || (english ? 'All dates' : 'সব তারিখ (All History)')}</span>
            </div>
          </div>
          <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className={`btn btn-sm ${selectedHistoryDate === todayStr ? 'btn-primary' : 'btn-ghost'}`}
              onClick={() => { setSelectedHistoryDate(todayStr); setIsCalendarOpen(false); }}>
              {english ? 'Today' : 'আজকের তারিখ'} ({todayStr})
            </button>
            <button type="button" className={`btn btn-sm ${selectedHistoryDate === '' ? 'btn-dark' : 'btn-ghost'}`}
              onClick={() => { setSelectedHistoryDate(''); setIsCalendarOpen(false); }}>
              {english ? 'All dates' : 'সব তারিখ দেখুন'}
            </button>
          </div>
        </div>

        {isCalendarOpen && (
          <div className="cal-pop fade">
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingBottom: 10, borderBottom: '1px solid var(--navy-line)' }}>
              <button type="button" className="cal-nav" onClick={() => {
                if (calViewMonth === 0) { setCalViewMonth(11); setCalViewYear(calViewYear - 1); } else setCalViewMonth(calViewMonth - 1);
              }}><ChevronLeft size={15} /></button>
              <div style={{ textAlign: 'center' }}>
                <div style={{ fontWeight: 800, fontSize: 14 }}>{monthNames[calViewMonth]} {calViewYear}</div>
                <div style={{ fontSize: 11, color: '#7DD3FC', fontWeight: 600 }}>{english ? `Entries this month: ${totalMonthEntries}` : `মাসিক মোট রেকর্ড: ${totalMonthEntries} টি`}</div>
              </div>
              <button type="button" className="cal-nav" onClick={() => {
                if (calViewMonth === 11) { setCalViewMonth(0); setCalViewYear(calViewYear + 1); } else setCalViewMonth(calViewMonth + 1);
              }}><ChevronRight size={15} /></button>
            </div>

            <div className="cal-grid" style={{ textAlign: 'center', marginBottom: 6 }}>
              {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map(d => (
                <div key={d} style={{ fontSize: 11, fontWeight: 700, color: '#8EA3C0' }}>{d}</div>
              ))}
            </div>

            <div className="cal-grid">
              {cells.map((dateStr, idx) => {
                if (!dateStr) return <div key={`e-${idx}`} style={{ height: 40 }} />;
                const dayNum = Number(dateStr.split('-')[2]);
                const count = getEntryCountForDate(dateStr);
                const isSelected = selectedHistoryDate === dateStr;
                const isToday = dateStr === todayStr;
                return (
                  <button key={dateStr} type="button" className="cal-day"
                    onClick={() => { setSelectedHistoryDate(dateStr); setIsCalendarOpen(false); }}
                    style={{
                      border: isSelected ? '1.5px solid #7DD3FC' : (isToday ? '1px solid #3B82F6' : '1px solid var(--navy-2)'),
                      backgroundColor: isSelected ? '#1D4ED8' : (count > 0 ? '#16335A' : 'transparent')
                    }}>
                    <span style={{ fontSize: 12, fontWeight: 700, lineHeight: 1 }}>{dayNum}</span>
                    {count > 0 && <span style={{ fontSize: 9, fontWeight: 800, color: isSelected ? '#fff' : '#7DD3FC', marginTop: 2, lineHeight: 1 }}>{count}{english ? '' : 'টি'}</span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </div>
    );
  };

  if (!currentUser) {
    return (
      <div className="login-wrap">
        <style>{ENTERPRISE_CSS}</style>
        <div className="login-brand">
          <SwaponLogo width={230} />

          <div className="login-brand-center">
            <h1 style={{ fontSize: 36, fontWeight: 800, lineHeight: 1.22, marginBottom: 14, textAlign: 'left', color: '#FFFFFF' }}>
              Enterprise Resource<br />Planning System
            </h1>
            <p style={{ color: '#C5D3E8', fontSize: 14.5, marginBottom: 28, lineHeight: 1.65, textAlign: 'left' }}>
              সকল ডিপার্টমেন্টের কাজ, প্রোডাকশন, স্টক, হাজিরা ও রিপোর্ট এক জায়গায় — পরিষ্কার, নিরাপদ ও সহজে ব্যবহারযোগ্য।
            </p>
            <ul style={{ padding: 0, margin: 0, textAlign: 'left' }}>
              <li><CheckCircle2 size={18} color="#38BDF8" /> ডিপার্টমেন্ট-ভিত্তিক সুরক্ষিত অ্যাক্সেস</li>
              <li><CheckCircle2 size={18} color="#38BDF8" /> রিয়েল-টাইম ক্লাউড ডেটাবেস</li>
              <li><CheckCircle2 size={18} color="#38BDF8" /> দৈনিক রিপোর্ট, হাজিরা ও ক্যালেন্ডার হিস্ট্রি</li>
            </ul>
          </div>

          <div style={{ fontSize: 12, color: '#7C93B3', textAlign: 'left' }}>© Swapon's World & Stone Rose BD</div>
        </div>

        <div className="login-form-col">
          <div className="login-card fade">
            <div style={{ marginBottom: 24 }}>
              <SwaponLogo width={170} dark />
              <h2 style={{ fontSize: 21, fontWeight: 800, color: 'var(--text-strong)', marginTop: 20 }}>লগইন করুন</h2>
              <p style={{ color: 'var(--muted)', fontSize: 13, marginTop: 4 }}>আপনার ডিপার্টমেন্টের ইউজারনেম ও পাসওয়ার্ড দিন</p>
            </div>
            <form onSubmit={handleLogin}>
              <div style={{ marginBottom: 16 }}>
                <Field label="Username">
                  <div className="input-icon">
                    <User size={17} />
                    <input type="text" required className="input" placeholder="যেমন: boss, admin, gm, creative"
                      value={usernameInput} onChange={(e) => setUsernameInput(e.target.value)} />
                  </div>
                </Field>
              </div>
              <div style={{ marginBottom: 22 }}>
                <Field label="Password">
                  <div className="input-icon">
                    <Lock size={17} />
                    <input type={showPassword ? 'text' : 'password'} required className="input" placeholder="••••••••"
                      value={passwordInput} onChange={(e) => setPasswordInput(e.target.value)} />
                    <button type="button" className="eye-btn" onClick={() => setShowPassword(!showPassword)}>
                      {showPassword ? <EyeOff size={17} /> : <Eye size={17} />}
                    </button>
                  </div>
                </Field>
              </div>
              {loginError && <div className="alert-err"><AlertCircle size={16} /> {loginError}</div>}
              <button type="submit" className="btn btn-primary btn-block" style={{ padding: 13, fontSize: 14 }}>
                নিরাপদ লগইন করুন
              </button>
            </form>
          </div>
        </div>
      </div>
    );
  }

  const activeDeptObj = USERS.find(u => u.id === activeDeptId) || currentUser;
  const hasAccessToActive = currentUser.id === 'dashboard' || currentUser.id === activeDeptId;
  const isBoss = currentUser.id === 'dashboard';

  const dateFilteredAllTasks = regularTasks.filter(t => matchesSelectedDate(getTaskDate(t)));
  const deptTasks = dateFilteredAllTasks.filter(t => t.role === activeDeptId);
  const deptDoneCount = deptTasks.filter(t => isDoneStatus(t.status)).length;
  const deptPendingCount = deptTasks.length - deptDoneCount;

  // Creative IT Studio Derived Data
  const dbCreativeTasks = regularTasks
    .filter(t => t.role === 'creative_it')
    .map(t => {
      const clean = formatCleanTitle(t.title);
      const isDesign = clean.startsWith('[DESIGN]');
      const isShoot = clean.startsWith('[VIDEOGRAPHER]');
      const done = isDoneStatus(t.status);
      return {
        id: `db-${t.id}`,
        dbId: t.id,
        rawDbTask: t,
        isFromDb: true,
        title: clean.replace(/^\[(VIDEOGRAPHER|VIDEO|DESIGN)\]\s*/, ''),
        assignee: isDesign ? 'designer' : isShoot ? 'videographer' : 'video_editor',
        assigneeName: isDesign ? 'গ্রাফিক ডিজাইনার' : isShoot ? 'সিনেমাটোগ্রাফার / শুটার' : 'ভিডিও এডিটর',
        department: isDesign ? 'design' : isShoot ? 'shoot' : 'video',
        deadlineCategory: 'today',
        dueDate: getTaskDate(t),
        completed: done,
        statusState: done ? 'completed' : undefined,
        notes: `ERP সময়: ${t.time || ''}`
      };
    });

  const mergedStudioTasks = [
    ...dbCreativeTasks,
    ...studioTasks.filter(st => !dbCreativeTasks.some(dt => dt.title === st.title))
  ];

  const filteredStudioRoleTasks = mergedStudioTasks.filter(t =>
    studioRoleFilter === 'all' ? true : t.assignee === studioRoleFilter
  );

  const getStudioMeta = (task) => {
    if (task.completed) return { label: 'সম্পন্ন', badge: 'green', cls: 'done', cat: 'completed' };
    if (task.statusState === 'not_done') return { label: 'কাজ হয় নাই', badge: 'red', cls: 'not-done', cat: 'not_done' };
    if (task.isUrgent || task.deadlineCategory === 'today') return { label: 'আজকের জরুরি', badge: 'amber', cls: '', cat: 'today' };
    return { label: '৭ দিনের ভেতর', badge: 'purple', cls: 'week', cat: 'week' };
  };

  const studioPendingTasks = filteredStudioRoleTasks.filter(t => !t.completed);
  const studioApprovedTasks = filteredStudioRoleTasks.filter(t => t.completed);
  const studioVisibleTasks = taskSectionTab === 'approved'
    ? studioApprovedTasks
    : studioPendingTasks.filter(t => statusColorFilter === 'all' || getStudioMeta(t).cat === statusColorFilter);

  const studioTotalCount = filteredStudioRoleTasks.length;
  const studioDoneCount = studioApprovedTasks.length;
  const studioTodayCount = filteredStudioRoleTasks.filter(t => !t.completed && (t.deadlineCategory === 'today' || t.isUrgent)).length;
  const studioNotDoneCount = filteredStudioRoleTasks.filter(t => !t.completed && t.statusState === 'not_done').length;
  const studioWeekCount = filteredStudioRoleTasks.filter(t => !t.completed && (t.deadlineCategory === '7days' || t.deadlineCategory === '3days')).length;
  const studioPct = studioTotalCount ? Math.round((studioDoneCount / studioTotalCount) * 100) : 0;

  const filteredStudioFiles = studioFiles.filter(f => {
    const roleMatch = studioRoleFilter === 'all' || f.owner === studioRoleFilter;
    const typeMatch = fileTypeFilter === 'all' || f.fileType === fileTypeFilter;
    const qMatch = f.title.toLowerCase().includes(fileSearch.toLowerCase()) ||
      f.fileName.toLowerCase().includes(fileSearch.toLowerCase()) ||
      (f.notes && f.notes.toLowerCase().includes(fileSearch.toLowerCase()));
    return roleMatch && typeMatch && qMatch;
  });
  const pendingStudioFiles = filteredStudioFiles.filter(f => f.status !== 'approved');
  const approvedStudioFiles = filteredStudioFiles.filter(f => f.status === 'approved');

  // Factory
  const fm = factoryMonth || todayStr.slice(0, 7);
  const filteredFactoryList = factoryList.filter(f => matchesSelectedDate(f.production_date));
  const filteredFactoryPcs = filteredFactoryList.reduce((a, i) => a + num(i.quantity), 0);
  const totalFactoryPcs = factoryList.reduce((a, i) => a + num(i.quantity), 0);
  const swaponPcs = filteredFactoryList.filter(i => i.brand_type === "Swapon's World").reduce((a, i) => a + num(i.quantity), 0);
  const stonePcs = filteredFactoryList.filter(i => i.brand_type === 'Stone Rose').reduce((a, i) => a + num(i.quantity), 0);

  const monthFactoryList = factoryList.filter(f => (f.production_date || '').slice(0, 7) === fm);
  const cleanCat = (c) => c.replace(/^\d+\.\s*/, '');
  const sumCat = (list, brand, cat) =>
    list.filter(i => i.brand_type === brand && i.category_name === cat).reduce((a, i) => a + num(i.quantity), 0);

  const buildBrandRows = (brand, cats) => cats.map(cat => ({
    cat,
    day: sumCat(filteredFactoryList, brand, cat),
    month: sumCat(monthFactoryList, brand, cat),
    all: sumCat(factoryList, brand, cat)
  }));
  const swaponRows = buildBrandRows("Swapon's World", customOptions.swaponCats);
  const stoneRows = buildBrandRows('Stone Rose', customOptions.stoneRoseCats);
  const sumRows = (rows, key) => rows.reduce((a, r) => a + r[key], 0);
  const monthGrandTotal = sumRows(swaponRows, 'month') + sumRows(stoneRows, 'month');

  const [fmYear, fmMonth] = fm.split('-').map(Number);
  const daysInFacMonth = new Date(fmYear, fmMonth, 0).getDate();
  const monthDaily = Array.from({ length: daysInFacMonth }, (_, i) => {
    const ds = `${fm}-${String(i + 1).padStart(2, '0')}`;
    return { ds, day: i + 1, pcs: monthFactoryList.filter(f => f.production_date === ds).reduce((a, x) => a + num(x.quantity), 0) };
  });
  const monthDailyMax = Math.max(1, ...monthDaily.map(d => d.pcs));
  const monthActiveDays = monthDaily.filter(d => d.pcs > 0).length;
  const monthAvgPerDay = monthActiveDays ? Math.round(monthGrandTotal / monthActiveDays) : 0;

  const prodTrend = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(); d.setDate(d.getDate() - (6 - i));
    const ds = localDateStr(d);
    return {
      ds, label: ds.slice(8) + '/' + ds.slice(5, 7),
      total: factoryList.filter(f => f.production_date === ds).reduce((a, x) => a + num(x.quantity), 0)
    };
  });
  const prodTrendMax = Math.max(1, ...prodTrend.map(d => d.total));

  const catRowsAll = [
    ...swaponRows.map(r => ({ label: cleanCat(r.cat), brand: "Swapon's", day: r.day })),
    ...stoneRows.map(r => ({ label: cleanCat(r.cat), brand: 'Stone Rose', day: r.day }))
  ].filter(r => r.day > 0).sort((a, b) => b.day - a.day);
  const catRowsMax = Math.max(1, ...catRowsAll.map(r => r.day));

  const downloadMonthCsv = () => {
    const lines = ['Month,Brand,Category,Pcs'];
    swaponRows.forEach(r => lines.push(`${fm},Swapon's World,${cleanCat(r.cat)},${r.month}`));
    stoneRows.forEach(r => lines.push(`${fm},Stone Rose,${cleanCat(r.cat)},${r.month}`));
    lines.push(`${fm},TOTAL,,${monthGrandTotal}`);
    const blob = new Blob(['\uFEFF' + lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `production-report-${fm}.csv`; a.click();
    URL.revokeObjectURL(url);
  };

  const renderCatTiles = (rows) => {
    const maxDay = Math.max(1, ...rows.map(r => r.day));
    const sorted = [...rows].sort((a, b) => b.day - a.day);
    return (
      <div className="cat-grid">
        {sorted.map(r => (
          <div key={r.cat} className={`cat-tile ${r.day ? 'on' : 'off'}`}>
            <div className="nm">{cleanCat(r.cat)}</div>
            <div className="pc">
              {r.day.toLocaleString()}
              <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--muted)', marginLeft: 4 }}>pcs</span>
            </div>
            <div className="progress" style={{ marginTop: 8, height: 5 }}><div style={{ width: `${(r.day / maxDay) * 100}%` }} /></div>
            <div style={{ fontSize: 11, color: 'var(--muted)', marginTop: 6 }}>
              মাসে: <b>{r.month.toLocaleString()}</b> • মোট: <b>{r.all.toLocaleString()}</b>
            </div>
          </div>
        ))}
      </div>
    );
  };

  const renderBrandSummary = (brandName, rows, badgeClass) => {
    const maxMonth = Math.max(1, ...rows.map(r => r.month));
    return (
      <div className="table-wrap">
        <table className="erp-table">
          <thead>
            <tr>
              <th style={{ width: 50 }}>নং</th><th>ক্যাটাগরি</th>
              <th className="num">নির্বাচিত দিন</th><th className="num">মাসিক ({fm})</th>
              <th style={{ minWidth: 140 }}>মাসিক গ্রাফ</th><th className="num">সর্বমোট</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((r, i) => (
              <tr key={r.cat}>
                <td style={{ color: 'var(--muted)', fontWeight: 700 }}>{i + 1}</td>
                <td style={{ fontWeight: 600, color: 'var(--text-strong)' }}>{cleanCat(r.cat)}</td>
                <td className="num" style={{ color: r.day ? 'var(--primary)' : 'var(--muted)', fontWeight: r.day ? 800 : 500 }}>{r.day ? `${r.day.toLocaleString()} pcs` : '—'}</td>
                <td className="num" style={{ color: r.month ? 'var(--text-strong)' : 'var(--muted)', fontWeight: r.month ? 800 : 500 }}>{r.month ? `${r.month.toLocaleString()} pcs` : '—'}</td>
                <td><div className="progress"><div style={{ width: `${(r.month / maxMonth) * 100}%` }} /></div></td>
                <td className="num" style={{ color: 'var(--muted)' }}>{r.all ? `${r.all.toLocaleString()} pcs` : '—'}</td>
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td colSpan={2}><span className={`badge ${badgeClass}`}>{brandName}</span> মোট</td>
              <td className="num">{sumRows(rows, 'day').toLocaleString()} pcs</td>
              <td className="num">{sumRows(rows, 'month').toLocaleString()} pcs</td>
              <td />
              <td className="num">{sumRows(rows, 'all').toLocaleString()} pcs</td>
            </tr>
          </tfoot>
        </table>
      </div>
    );
  };

  const filteredFabricList = fabricList.filter(f => matchesSelectedDate(dateOfISO(f.created_at)));
  const fabricTotalValue = filteredFabricList.reduce((a, f) => a + num(f.total_price ?? num(f.total_quantity) * num(f.unit_price)), 0);
  const fabricTotalQty = filteredFabricList.reduce((a, f) => a + num(f.total_quantity), 0);
  const fabricTotalUsed = filteredFabricList.reduce((a, f) => a + num(f.used_quantity), 0);
  const fabricTotalShort = filteredFabricList.reduce((a, f) => a + num(f.shortage_quantity), 0);
  const selectedInView = filteredFabricList.filter(f => selectedFabricIds.includes(f.id)).map(f => f.id);
  const allFabricSelected = filteredFabricList.length > 0 && selectedInView.length === filteredFabricList.length;

  const filteredOrders = ordersList.filter(o => matchesSelectedDate(o.order_date));
  const ordBy = (s) => filteredOrders.filter(o => o.status === s).length;
  const ordRevenue = filteredOrders.filter(o => o.status !== 'Cancelled' && o.status !== 'Returned').reduce((a, o) => a + num(o.amount), 0);
  const ordSuccessPct = filteredOrders.length === 0 ? 0 : Math.round((ordBy('Delivered') / filteredOrders.length) * 100);
  const riskyPhones = ordersList.reduce((acc, o) => {
    if (['Cancelled', 'Returned'].includes(o.status) && o.phone) acc[o.phone] = (acc[o.phone] || 0) + 1;
    return acc;
  }, {});

  const execDepts = USERS.filter(u => u.id !== 'dashboard' && u.id !== 'orders');
  const execTasks = dateFilteredAllTasks.filter(t => t.role !== 'orders');
  const totalFilteredTasks = execTasks.length;
  const totalFilteredDone = execTasks.filter(t => isDoneStatus(t.status)).length;
  const totalFilteredPending = totalFilteredTasks - totalFilteredDone;
  const completionPct = totalFilteredTasks === 0 ? 0 : Math.round((totalFilteredDone / totalFilteredTasks) * 100);

  const workforce = [...headOfficeRoster, ...afternoonRoster].filter(r => r.status !== 'Day Off' && r.status !== 'Leave');
  const workPresent = workforce.filter(r => r.status === 'Present' || r.status === 'Late').length;
  const attRate = workforce.length ? Math.round((workPresent / workforce.length) * 100) : 0;
  const facRate = facTotalSeats ? Math.round((facPresentCount / facTotalSeats) * 100) : 0;

  const prettyDate = new Date().toLocaleDateString('bn-BD', { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' });

  const renderTaskTable = (rows, { showDept = false, canDelete = false } = {}) => (
    <div className="table-wrap">
      <table className="erp-table">
        <thead>
          <tr>
            <th style={{ width: 56 }}>নং</th>
            {showDept && <th>ডিপার্টমেন্ট</th>}
            <th>কাজের বিবরণ</th>
            <th>তারিখ</th>
            <th>সময়</th>
            <th>স্ট্যাটাস</th>
            <th className="ta-right">অ্যাকশন</th>
          </tr>
        </thead>
        <tbody>
          {rows.length === 0 ? (
            <tr><td colSpan={showDept ? 7 : 6} className="empty">
              এই তারিখে কোনো কাজের রেকর্ড নেই। ওপরের ক্যালেন্ডার থেকে অন্য তারিখ সিলেক্ট করুন।
            </td></tr>
          ) : rows.map((task, idx) => {
            const dInfo = USERS.find(u => u.id === task.role);
            return (
              <tr key={task.id} className={isDoneStatus(task.status) ? 'row-done' : ''}>
                <td style={{ fontWeight: 700, color: 'var(--muted)' }}>{idx + 1}</td>
                {showDept && <td><span className="badge blue">{dInfo?.name || task.role}</span></td>}
                <td><span className="task-text">{formatCleanTitle(task.title)}</span></td>
                <td style={{ color: 'var(--muted)', fontWeight: 600, fontSize: 12.5 }}>{getTaskDate(task)}</td>
                <td style={{ color: 'var(--muted)', fontSize: 12.5 }}>{task.time}</td>
                <td>
                  <select className="input" style={{ padding: '6px 10px', fontSize: 12.5, fontWeight: 600, width: 140 }}
                    value={task.status} onChange={(e) => toggleTaskStatus(task, e.target.value)}>
                    {[...new Set([...customOptions.statuses, task.status])].map(st => <option key={st} value={st}>{st}</option>)}
                  </select>
                </td>
                <td className="ta-right">
                  <TaskActions task={task} onStatus={toggleTaskStatus} onDelete={deleteTask} canDelete={canDelete} />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );

  const applyFilters = (list, withDept = false) =>
    list.filter(t =>
      (filterStatus === 'ALL' || t.status === filterStatus) &&
      (!withDept || filterDept === 'ALL' || t.role === filterDept) &&
      formatCleanTitle(t.title).toLowerCase().includes(searchQuery.toLowerCase())
    );

  const renderToolbar = (withDept = false) => (
    <div className="toolbar">
      <div className="search-box">
        <Search size={15} />
        <input type="text" className="input" placeholder="সার্চ করুন..." value={searchQuery} onChange={e => setSearchQuery(e.target.value)} />
      </div>
      {withDept && (
        <select className="input" style={{ width: 190 }} value={filterDept} onChange={e => setFilterDept(e.target.value)}>
          <option value="ALL">সব ডিপার্টমেন্ট</option>
          {execDepts.map(u => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
      )}
      <select className="input" style={{ width: 160 }} value={filterStatus} onChange={e => setFilterStatus(e.target.value)}>
        <option value="ALL">সব স্ট্যাটাস</option>
        {customOptions.statuses.map(s => <option key={s} value={s}>{s}</option>)}
      </select>
    </div>
  );

  const workDate = selectedHistoryDate || todayStr;
  const erpCtx = {
    currentUser: { ...currentUser, isBoss }, USERS, seenMap, activeDept: activeDeptId,
    underHead: (
      <>
        <DeptGuide deptId={activeDeptId} />
        {GAME_DEPTS.includes(activeDeptId) && <TodayScore deptId={activeDeptId} />}
      </>
    ), workDate, todayStr, go: setActiveDeptId,
    tasks: regularTasks, getRecords, addRecord, updateRecord, deleteRecord, getConfig, setConfig,
    att: { staff: [...headOfficeRoster, ...afternoonRoster], factory: factoryAttRoster, saved: attendanceSaved },
    attendanceSheets: tasks.filter(t => t.role === 'attendance_sheet').map(t => {
      const m = (t.title || '').match(/^\[(\d{4}-\d{2}-\d{2})\] \[ATTENDANCE_DATA\] (.*)$/s);
      if (!m) return null;
      try { return { date: m[1], ...JSON.parse(m[2]) }; } catch (e) { return null; }
    }).filter(Boolean),
    factoryList, fabricList, addProduction, updateProduction, deleteProduction, addFabric, updateFabric, deleteFabric,
    insertTask: insertTaskToSupabase, toggleTaskStatus, deleteTask, assignTask, notify,
  };
  const persistRoster = (key, list) => setConfig(key, list.map(r => ({ ...r, status: 'Present', inTime: '' })));
  const canAssign = ASSIGNER_IDS.includes(currentUser.id);

  return (
    <ERPContext.Provider value={erpCtx}>
    <div className="app-shell">
      <style>{ENTERPRISE_CSS + EXTRA_CSS + GAME_CSS + FACTORY2_CSS + STOCK_CSS + REPORT_CSS + LIVE_CSS + THEME_CSS}</style>

      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-brand">
          <SwaponLogo width={158} />
        </div>

        <div className="sidebar-scroll">
          {DEPT_GROUPS.map(group => (
            <div key={group.label}>
              <div className="nav-group-label">{group.label}</div>
              {group.ids.map(id => {
                const dept = USERS.find(u => u.id === id);
                if (!dept) return null;
                const Icon = dept.icon;
                const canOpen = currentUser.id === 'dashboard' || currentUser.id === dept.id;
                const sub = dept.id === 'warehouse' && canOpen && activeDeptId === 'warehouse';
                return (
                  <React.Fragment key={dept.id}>
                  <button onClick={() => setActiveDeptId(dept.id)} aria-expanded={dept.id === 'warehouse' ? sub : undefined}
                    className={`nav-item ${activeDeptId === dept.id ? 'active' : ''} ${!canOpen ? 'locked' : ''}`}>
                    <span style={{ display: 'flex', alignItems: 'center', gap: 10, minWidth: 0 }}>
                      <Icon size={16} style={{ flexShrink: 0 }} />
                      <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dept.name}</span>
                    </span>
                    {!canOpen && <Lock size={12} style={{ flexShrink: 0 }} />}
                  </button>
                  {sub && <div className="nav-sub">{WH_VIEWS.map(([k, l, Icon]) => <React.Fragment key={k}><button type="button" aria-current={whView === k && k === 'stock' ? 'page' : undefined} aria-expanded={k === 'report' ? whView === 'report' : undefined} className={whView === k ? 'on' : ''} onClick={() => setWhView(k)}><Icon size={15} /> {l}</button>{k === 'report' && whView === 'report' && <div className="nav-sub2">{REPORT_VIEWS.map(([rk, rl]) => <button key={rk} type="button" aria-current={repView === rk ? 'page' : undefined} className={repView === rk ? 'on' : ''} onClick={() => setRepView(rk)}>{rl}</button>)}</div>}</React.Fragment>)}</div>}
                  </React.Fragment>
                );
              })}
            </div>
          ))}
        </div>

        <div className="sidebar-foot">
          <div className="x-user">
            <span className="x-user-av">{currentUser.name.split(/\s+/).map(w => w[0]).join('').slice(0, 2).toUpperCase()}</span>
            <span className="x-user-txt"><b>{currentUser.name}</b><small>{currentUser.isBoss ? '👑 সব প্যানেলের অ্যাক্সেস' : `@${currentUser.username}`}</small></span>
          </div>
          <div className="x-user-actions">
            <button type="button" onClick={() => { setPwMsg(''); setPwOpen(true); }}><Lock size={14} /> {activeDeptId === 'warehouse' ? 'Password' : 'পাসওয়ার্ড'}</button>
            <button type="button" className="out" onClick={handleLogout}><LogOut size={14} /> {activeDeptId === 'warehouse' ? 'Log out' : 'লগআউট'}</button>
          </div>
        </div>
      </aside>

      {pwOpen && (
        <Modal title="🔒 পাসওয়ার্ড বদলান" sub="ডিপার্টমেন্ট লগইন সুরক্ষা" onClose={() => setPwOpen(false)}>
          <form onSubmit={savePassword}>
            <div style={{ display: 'grid', gap: 12 }}>
              {currentUser.id === 'dashboard' && (
                <label className="field"><span>কোন ডিপার্টমেন্টের পাসওয়ার্ড</span>
                  <select className="input" value={pwForm.dept || currentUser.id} onChange={e => setPwForm({ ...pwForm, dept: e.target.value })}>
                    {USERS.map(u => <option key={u.id} value={u.id}>{u.name} ({u.username})</option>)}
                  </select>
                </label>
              )}
              {(currentUser.id !== 'dashboard' || !pwForm.dept || pwForm.dept === currentUser.id) && (
                <label className="field"><span>বর্তমান পাসওয়ার্ড</span><input className="input" type="password" required value={pwForm.old} onChange={e => setPwForm({ ...pwForm, old: e.target.value })} /></label>
              )}
              <label className="field"><span>নতুন পাসওয়ার্ড (কমপক্ষে ৬ অক্ষর)</span><input className="input" type="password" required value={pwForm.next} onChange={e => setPwForm({ ...pwForm, next: e.target.value })} /></label>
              <label className="field"><span>নতুন পাসওয়ার্ড আবার দিন</span><input className="input" type="password" required value={pwForm.again} onChange={e => setPwForm({ ...pwForm, again: e.target.value })} /></label>
              {pwMsg && <div className="badge red" style={{ padding: '8px 12px', whiteSpace: 'normal' }}>{pwMsg}</div>}
              <div className="card-sub">বস যেকোনো ডিপার্টমেন্টের পাসওয়ার্ড রিসেট করতে পারবেন। পাসওয়ার্ড বদলালে ওই ডিপার্টমেন্টের পুরনো লগইন সেশন বাতিল হয়ে যাবে।</div>
              <button className="btn btn-primary" type="submit">সেভ করুন</button>
            </div>
          </form>
        </Modal>
      )}

      {/* MAIN */}
      <div className="main-col">
        <header className="topbar">
          <div className="crumbs">
            <span>Swapon's World ERP</span><span>/</span><strong>{activeDeptObj.name}</strong>{activeDeptId === 'warehouse' && <><span>/</span><strong>{WH_VIEWS.find(v => v[0] === whView)[1]}</strong>{whView === 'report' && <><span>/</span><strong>{REPORT_VIEWS.find(v => v[0] === repView)[1]}</strong></>}</>}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
            {currentUser.id === 'dashboard' && <span className="badge blue" style={{ padding: '6px 14px' }}>👑 Boss Access{activeDeptId === 'warehouse' ? '' : ' — সব প্যানেল আনলকড'}</span>}
            {canAssign && <AssignTaskButton label={activeDeptId === 'warehouse' ? 'Give task' : 'কাজ দিন'} />}
            <button type="button" className="x-search-btn" onClick={() => setPaletteOpen(true)} title="যেকোনো ডিপার্টমেন্টে দ্রুত যান">
              <Search size={14} /> <span>{activeDeptId === 'warehouse' ? 'Quick search' : 'দ্রুত খুঁজুন'}</span> <kbd>Ctrl K</kbd>
            </button>
            <div className="x-bell">
              <button className={`btn btn-ghost x-bell-btn ${bellCount ? 'ring' : ''}`} title="নোটিফিকেশন" onClick={() => {
                setBellOpen(!bellOpen);
                if (unseen.length) setBellTab('in'); else if (unseenUpdates.length) setBellTab('up');
                try { if (window.Notification && Notification.permission === 'default') Notification.requestPermission(); } catch (e) { /* ignore */ }
              }}>
                <Bell size={17} />
              </button>
              {bellCount > 0 && <span className="dot">{bellCount > 99 ? '99+' : bellCount}</span>}
              {bellOpen && (
                <>
                  <div className="x-drop-veil" onClick={() => setBellOpen(false)} />
                  <div className="x-drop">
                    <div className="x-drop-head">
                      <span>🔔 নোটিফিকেশন</span>
                      {bellCount > 0 && <button className="btn btn-ghost btn-sm" onClick={markAllSeen}>সব পড়া হয়েছে</button>}
                    </div>
                    <div className="x-drop-tabs">
                      <button type="button" className={bellTab === 'in' ? 'on' : ''} onClick={() => setBellTab('in')}>আমার কাছে আসা কাজ {unseen.length > 0 && <b>{unseen.length}</b>}</button>
                      <button type="button" className={bellTab === 'up' ? 'on' : ''} onClick={() => setBellTab('up')}>আমার পাঠানো কাজের আপডেট {unseenUpdates.length > 0 && <b>{unseenUpdates.length}</b>}</button>
                    </div>
                    <div style={{ maxHeight: 420, overflowY: 'auto' }}>
                      {bellTab === 'in' && (incoming.length === 0 ? <div className="x-empty" style={{ margin: 12 }}>এখনও কেউ কাজ পাঠায়নি</div> : incoming.slice(0, 25).map(t => (
                        <div key={t.id} className={`x-note ${seenIds.includes(t.id) ? '' : 'new'}`} onClick={() => openTaskFromAlert([t])}>
                          <div style={{ display: 'flex', gap: 6, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                            {!seenIds.includes(t.id) && <span className="x-live-dot" />}
                            <span className="badge indigo">{USERS.find(u => u.id === t.from)?.name || t.from}</span>
                            {t.prio && <span className={`badge ${t.prio === 'Urgent' ? 'red' : t.prio === 'High' ? 'amber' : 'green'}`}>{t.prio}</span>}
                            <span className={`badge ${isDoneStatus(t.status) ? 'green' : 'gray'}`}>{t.status}</span>
                          </div>
                          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-strong)' }}>{t.text}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>{t.date} {t.time}{t.due ? ` • ডেডলাইন ${t.due}` : ''}{t.to ? ` • ${t.to}` : ''}</div>
                        </div>
                      )))}
                      {bellTab === 'up' && (updates.length === 0 ? <div className="x-empty" style={{ margin: 12 }}>আপনার পাঠানো কোনো কাজ এখনও সম্পন্ন হয়নি</div> : updates.slice(0, 25).map(t => (
                        <div key={t.id} className={`x-note ${seenLocal.includes(doneKey(t.id)) ? '' : 'new'}`} onClick={() => markSeen([doneKey(t.id)])}>
                          <div style={{ display: 'flex', gap: 6, marginBottom: 4, flexWrap: 'wrap', alignItems: 'center' }}>
                            <span className="badge green">✅ সম্পন্ন</span>
                            <span className="badge blue">{USERS.find(u => u.id === t.role)?.name || t.role}</span>
                            {t.to && <span className="badge gray">👤 {t.to}</span>}
                          </div>
                          <div style={{ fontWeight: 600, fontSize: 13, color: 'var(--text-strong)' }}>{t.text}</div>
                          <div style={{ fontSize: 11.5, color: 'var(--muted)', marginTop: 2 }}>পাঠানো: {t.date} {t.time}</div>
                        </div>
                      )))}
                    </div>
                  </div>
                </>
              )}
            </div>
            <button className="btn btn-ghost" onClick={() => fetchAllData()}>
              <RefreshCw size={14} className={loading ? 'spin' : ''} /> {activeDeptId === 'warehouse' ? 'Refresh' : 'রিফ্রেশ'}
            </button>
          </div>
        </header>

        <main key={activeDeptId} className="content fade">
          {!hasAccessToActive ? (
            <Card style={{ padding: '56px 32px', textAlign: 'center', maxWidth: 540, margin: '40px auto' }}>
              <div style={{ width: 62, height: 62, borderRadius: 16, background: 'var(--red-soft)', color: 'var(--red)', display: 'flex', alignItems: 'center', justifyContent: 'center', margin: '0 auto 16px' }}>
                <Lock size={30} />
              </div>
              <h2 style={{ fontSize: 20, fontWeight: 800, marginBottom: 8, textAlign: 'center' }}>Access Restricted (অনুমতি নেই)</h2>
              <p style={{ color: 'var(--muted)', fontSize: 14, marginBottom: 22, textAlign: 'center' }}>
                আপনি বর্তমানে <strong>{currentUser.name}</strong> প্যানেলে লগইন আছেন। শুধুমাত্র <strong>Boss (Executive Dashboard)</strong> সব প্যানেলে প্রবেশ ও এডিট করতে পারবেন।
              </p>
              <button className="btn btn-primary" onClick={() => setActiveDeptId(currentUser.id)}>আপনার ডিপার্টমেন্টে ফিরে যান</button>
            </Card>
          ) : (
            <>
              {renderCalendar()}
              {['dashboard', 'admin', 'creative_it'].includes(activeDeptId) && <DeptGuide deptId={activeDeptId} />}
              {['admin', 'creative_it'].includes(activeDeptId) && <TodayScore deptId={activeDeptId} />}
              <SafeArea resetKey={activeDeptId}>

              {/* 1. BOSS EXECUTIVE DASHBOARD */}
              {activeDeptId === 'dashboard' && <Executive />}

              {/* 2. ADMIN DEPARTMENT */}
              {activeDeptId === 'admin' && (
                <div>
                  <PageHeader icon={ShieldCheck} title="Admin Department — Daily Attendance & Operations" subtitle="হাজিরা, ছুটি, রিকুইজিশন, অ্যাসেট, নোটিশ ও স্টাফ ডিরেক্টরি — সব অ্যাডমিন কাজ এক জায়গায়" />
                  <NoticeBoard />
                  <AssignedInbox role="admin" />
                  {!attendanceSaved && <div className="x-banner">⚠ {selectedHistoryDate || todayStr} তারিখের হাজিরা এখনও সেভ করা হয়নি — মার্ক করে "হাজিরা রিপোর্ট সেভ করুন" চাপুন, তাহলে বস ড্যাশবোর্ডে দেখতে পাবেন।</div>}

                  <div className="grid-kpi">
                    <StatCard tone="green" icon={CheckCircle2} label="Head Office & Shop Present" value={`${hoPresent} জন`} sub={`Late: ${hoLate} • Absent: ${hoAbsent} • Off/Leave: ${hoOffLeave}`} subHighlight />
                    <StatCard tone="blue" icon={Clock} label="Afternoon Shift Present" value={`${afPresent} / ${afternoonRoster.length}`} sub={`Late: ${afLate} • Absent: ${afAbsent}`} />
                    <StatCard tone="indigo" icon={Factory} label={`Factory Present (Total ${facTotalSeats})`} value={`${facPresentCount} জন`} sub={`Absent: ${facAbsentCount} জন`} />
                  </div>

                  <Card>
                    <CardHeader
                      title={`📋 দৈনিক হাজিরা রিপোর্ট (${selectedHistoryDate || todayStr})`}
                      subtitle="নামের পাশে ✓ (Present), ✗ (Absent) অথবা Late বাটনে ক্লিক করে সেভ করুন"
                      right={
                        <button type="button" className="btn btn-primary" onClick={handleSaveAttendanceSheet}>
                          <Save size={16} /> হাজিরা রিপোর্ট সেভ করুন
                        </button>
                      }
                    />

                    <div className="tab-row">
                      <button className={`tab ${attSubTab === 'head_office' ? 'active' : ''}`} onClick={() => setAttSubTab('head_office')}>
                        🏢 Head Office, Warehouse & Shop ({headOfficeRoster.length})
                      </button>
                      <button className={`tab ${attSubTab === 'afternoon' ? 'active' : ''}`} onClick={() => setAttSubTab('afternoon')}>
                        🌤️ Afternoon Shift ({afternoonRoster.length})
                      </button>
                      <button className={`tab ${attSubTab === 'factory' ? 'active' : ''}`} onClick={() => setAttSubTab('factory')}>
                        🏭 Factory Attendance Summary ({facTotalSeats})
                      </button>
                    </div>

                    {attSubTab === 'head_office' && (
                      <div>
                        <div className="table-wrap">
                          <table className="erp-table">
                            <thead>
                              <tr>
                                <th style={{ width: 55 }}>SL</th><th>Department</th><th>Employee Name</th><th>Shift Time</th><th>আসার সময়</th><th>Status</th>
                                <th className="ta-right">হাজিরা মার্ক করুন (✓ / ✗)</th>
                              </tr>
                            </thead>
                            <tbody>
                              {headOfficeRoster.map((emp, idx) => (
                                <tr key={`${emp.name}-${idx}`}>
                                  <td style={{ fontWeight: 700, color: 'var(--muted)' }}>{emp.sl}</td>
                                  <td><span className="badge blue">{emp.dept}</span></td>
                                  <td style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{emp.name}</td>
                                  <td style={{ color: 'var(--muted)', fontWeight: 600 }}>{emp.shift}</td>
                                  <td>
                                    <input type="time" className="input" style={{ width: 112, padding: '5px 8px', fontSize: 12.5 }} value={emp.inTime || ''}
                                      onChange={(e) => {
                                        const v = e.target.value;
                                        setHeadOfficeRoster(prev => prev.map((r, i) => {
                                          if (i !== idx) return r;
                                          const sh = /^d{1,2}:d{2}$/.test(r.shift || '') ? r.shift.padStart(5, '0') : null;
                                          const st = sh && v && (r.status === 'Present' || r.status === 'Late') ? (v > sh ? 'Late' : 'Present') : r.status;
                                          return { ...r, inTime: v, status: st };
                                        }));
                                      }} />
                                  </td>
                                  <td>
                                    <span className={`badge ${emp.status === 'Present' ? 'green' : emp.status === 'Absent' ? 'red' : emp.status === 'Late' ? 'amber' : 'gray'}`}>
                                      {emp.status}
                                    </span>
                                  </td>
                                  <td className="ta-right">
                                    <div style={{ display: 'inline-flex', gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
                                      <button type="button" className={`btn btn-sm btn-done ${emp.status === 'Present' ? 'on' : ''}`}
                                        onClick={() => setHeadOfficeRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: 'Present' } : r))}>✓ Present</button>
                                      <button type="button" className={`btn btn-sm btn-absent ${emp.status === 'Absent' ? 'on' : ''}`}
                                        onClick={() => setHeadOfficeRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: 'Absent' } : r))}>✗ Absent</button>
                                      <button type="button" className={`btn btn-sm btn-pending ${emp.status === 'Late' ? 'on' : ''}`}
                                        onClick={() => setHeadOfficeRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: 'Late' } : r))}>Late</button>
                                      <select className="input" style={{ width: 105, padding: '5px 8px', fontSize: 12, fontWeight: 600 }}
                                        value={emp.status} onChange={(e) => setHeadOfficeRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: e.target.value } : r))}>
                                        <option value="Present">Present</option><option value="Absent">Absent</option>
                                        <option value="Late">Late</option><option value="Day Off">Day Off</option><option value="Leave">Leave</option>
                                      </select>
                                      <button type="button" className="btn-icon-del" title="তালিকা থেকে বাদ দিন" onClick={() => {
                                        if (!window.confirm(`${emp.name} কে স্টাফ তালিকা থেকে বাদ দিবেন?`)) return;
                                        const next = headOfficeRoster.filter((_, i) => i !== idx);
                                        setHeadOfficeRoster(next);
                                        persistRoster('roster_ho', next);
                                      }}><Trash2 size={13} /></button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="divider-dash">
                          <select className="input" style={{ width: 210 }} value={newEmpDept} onChange={e => setNewEmpDept(e.target.value)}>
                            <option value="Head Office">Head Office</option>
                            <option value="Call Center Morning Team">Call Center Morning Team</option>
                            <option value="Service Team">Service Team</option>
                            <option value="Whole Sale">Whole Sale</option>
                            <option value="WearHouse">WearHouse</option>
                            <option value="Mirpur Shop">Mirpur Shop</option>
                            <option value="Dinajpur Shop">Dinajpur Shop</option>
                            <option value="Sylhet Shop">Sylhet Shop</option>
                          </select>
                          <input type="text" className="input" style={{ width: 220 }} placeholder="নতুন স্টাফের নাম..." value={newEmpName} onChange={e => setNewEmpName(e.target.value)} />
                          <input type="text" className="input" style={{ width: 110 }} placeholder="Shift (10:00)" value={newEmpShift} onChange={e => setNewEmpShift(e.target.value)} />
                          <button type="button" className="btn btn-dark btn-sm" onClick={() => {
                            if (!newEmpName.trim()) return;
                            const next = [...headOfficeRoster, { sl: headOfficeRoster.length + 1, dept: newEmpDept, name: newEmpName.trim(), shift: newEmpShift, status: 'Present' }];
                            setHeadOfficeRoster(next);
                            persistRoster('roster_ho', next);
                            setNewEmpName('');
                          }}>+ স্টাফ যোগ করুন</button>
                        </div>
                      </div>
                    )}

                    {attSubTab === 'afternoon' && (
                      <div className="table-wrap">
                        <table className="erp-table">
                          <thead>
                            <tr>
                              <th style={{ width: 60 }}>SL No</th><th>Department</th><th>Name</th><th>Shift Time</th><th>Status</th>
                              <th className="ta-right">হাজিরা মার্ক করুন (✓ / ✗)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {afternoonRoster.map((emp, idx) => (
                              <tr key={emp.name}>
                                <td style={{ fontWeight: 700, color: 'var(--muted)' }}>{emp.sl}</td>
                                <td><span className="badge indigo">{emp.dept}</span></td>
                                <td style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{emp.name}</td>
                                <td style={{ color: 'var(--muted)', fontWeight: 600 }}>{emp.shift}</td>
                                <td><span className={`badge ${emp.status === 'Present' ? 'green' : emp.status === 'Absent' ? 'red' : 'amber'}`}>{emp.status}</span></td>
                                <td className="ta-right">
                                  <div style={{ display: 'inline-flex', gap: 6 }}>
                                    <button type="button" className={`btn btn-sm btn-done ${emp.status === 'Present' ? 'on' : ''}`}
                                      onClick={() => setAfternoonRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: 'Present' } : r))}>✓ Present</button>
                                    <button type="button" className={`btn btn-sm btn-absent ${emp.status === 'Absent' ? 'on' : ''}`}
                                      onClick={() => setAfternoonRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: 'Absent' } : r))}>✗ Absent</button>
                                    <button type="button" className={`btn btn-sm btn-pending ${emp.status === 'Late' ? 'on' : ''}`}
                                      onClick={() => setAfternoonRoster(prev => prev.map((r, i) => i === idx ? { ...r, status: 'Late' } : r))}>Late</button>
                                  </div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}

                    {attSubTab === 'factory' && (
                      <div className="table-wrap">
                        <table className="erp-table">
                          <thead>
                            <tr><th>Department</th><th>Post</th><th className="num">Total</th><th className="num" style={{ width: 140 }}>Present (লিখুন)</th><th className="num">Absent</th></tr>
                          </thead>
                          <tbody>
                            {factoryAttRoster.map((row, idx) => {
                              const abs = Math.max(0, num(row.total) - num(row.present));
                              return (
                                <tr key={row.id}>
                                  <td style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{row.dept}</td>
                                  <td style={{ fontWeight: 600 }}>{row.post}</td>
                                  <td className="num" style={{ fontWeight: 700 }}>{row.total || '-'}</td>
                                  <td className="num">
                                    <input type="number" min="0" max={row.total} className="input"
                                      style={{ width: 90, textAlign: 'right', padding: '6px 10px', fontWeight: 700 }}
                                      value={row.present}
                                      onChange={(e) => {
                                        const val = Math.min(num(row.total), Math.max(0, num(e.target.value)));
                                        setFactoryAttRoster(prev => prev.map((r, i) => i === idx ? { ...r, present: val } : r));
                                      }} />
                                  </td>
                                  <td className="num" style={{ color: abs > 0 ? 'var(--red)' : 'var(--muted)', fontWeight: 800 }}>{abs > 0 ? abs : '-'}</td>
                                </tr>
                              );
                            })}
                          </tbody>
                          <tfoot>
                            <tr>
                              <td colSpan={2}>Total</td>
                              <td className="num">{facTotalSeats}</td>
                              <td className="num" style={{ color: 'var(--green)' }}>{facPresentCount}</td>
                              <td className="num" style={{ color: 'var(--red)' }}>{facAbsentCount}</td>
                            </tr>
                          </tfoot>
                        </table>
                      </div>
                    )}
                  </Card>

                  <AdminExtras />
                </div>
              )}

              {/* 3. CREATIVE IT — STUDIO WORKSPACE */}
              {activeDeptId === 'creative_it' && (
                <div className="studio-stack">
                  <PageHeader
                    icon={activeDeptObj.icon}
                    title="Creative IT Studio — প্রোডাকশন ও ডেলিভারেবল হাব"
                    subtitle="ভিডিও এডিটর, গ্রাফিক ডিজাইনার ও সিনেমাটোগ্রাফার — স্ক্রিপ্ট, রেফারেন্স ও ফাইল ম্যানেজমেন্ট"
                    right={
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                        <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddFileModal(true)}>
                          <Plus size={14} /> + ফাইল জমা দিন
                        </button>
                        <button type="button" className="btn btn-primary btn-sm" onClick={() => setShowAddTaskModal(true)}>
                          <Zap size={14} /> + নতুন অ্যাসাইনমেন্ট (অটোমেশন)
                        </button>
                      </div>
                    }
                  />

                  <AssignedInbox role="creative_it" />

                  <div className="tab-row">
                    {[
                      { id: 'all', label: 'সবার কাজ (All)' },
                      { id: 'video_editor', label: '🎬 ভিডিও এডিটর টিম' },
                      { id: 'designer', label: '🎨 গ্রাফিক ডিজাইনার' },
                      { id: 'videographer', label: '📹 সিনেমাটোগ্রাফার / শুট' },
                    ].map(r => (
                      <button
                        key={r.id}
                        type="button"
                        className={`tab ${studioRoleFilter === r.id ? 'active' : ''}`}
                        onClick={() => setStudioRoleFilter(r.id)}
                      >
                        {r.label}
                      </button>
                    ))}
                  </div>

                  <div className="studio-panel">
                    <div className="studio-progress-top">
                      <div>
                        <div style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-strong)' }}>
                          প্রোডাকশন অগ্রগতি: {studioDoneCount} / {studioTotalCount} ({studioPct}% সম্পন্ন)
                        </div>
                        <div className="progress" style={{ width: 240, marginTop: 8 }}>
                          <div style={{ width: `${studioPct}%` }} />
                        </div>
                      </div>

                      <div className="studio-chips-4" style={{ flex: '1 1 420px', maxWidth: 680 }}>
                        <button
                          type="button"
                          className={`studio-chip-btn ${taskSectionTab === 'pending' && statusColorFilter === 'today' ? 'active' : ''}`}
                          onClick={() => { setTaskSectionTab('pending'); setStatusColorFilter(statusColorFilter === 'today' ? 'all' : 'today'); }}
                        >
                          <span>🟡 আজকের কাজ</span>
                          <b>{studioTodayCount}</b>
                        </button>
                        <button
                          type="button"
                          className={`studio-chip-btn ${taskSectionTab === 'pending' && statusColorFilter === 'not_done' ? 'active' : ''}`}
                          onClick={() => { setTaskSectionTab('pending'); setStatusColorFilter(statusColorFilter === 'not_done' ? 'all' : 'not_done'); }}
                        >
                          <span>🔴 কাজ হয় নাই</span>
                          <b>{studioNotDoneCount}</b>
                        </button>
                        <button
                          type="button"
                          className={`studio-chip-btn ${taskSectionTab === 'pending' && statusColorFilter === 'week' ? 'active' : ''}`}
                          onClick={() => { setTaskSectionTab('pending'); setStatusColorFilter(statusColorFilter === 'week' ? 'all' : 'week'); }}
                        >
                          <span>🟣 ৭ দিন</span>
                          <b>{studioWeekCount}</b>
                        </button>
                        <button
                          type="button"
                          className={`studio-chip-btn ${taskSectionTab === 'approved' ? 'active' : ''}`}
                          onClick={() => { setTaskSectionTab('approved'); setStatusColorFilter('all'); }}
                        >
                          <span>🟢 সম্পন্ন</span>
                          <b>{studioDoneCount}</b>
                        </button>
                      </div>
                    </div>
                  </div>

                  <div className="studio-panel">
                    <div className="card-head">
                      <div>
                        <div className="card-title">স্টুডিও কাজের হাব ({filteredStudioRoleTasks.length} টি অ্যাসাইনমেন্ট)</div>
                        <div className="card-sub">স্ক্রিপ্ট কপি, রেফারেন্স ভিডিও লিংক এবং স্ট্যাটাস ম্যানেজমেন্ট</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8 }}>
                        <button
                          type="button"
                          className={`subtab ${taskSectionTab === 'pending' ? 'active' : ''}`}
                          onClick={() => { setTaskSectionTab('pending'); setStatusColorFilter('all'); }}
                        >
                          <Hourglass size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                          চলমান ও পেন্ডিং ({studioPendingTasks.length})
                        </button>
                        <button
                          type="button"
                          className={`subtab ${taskSectionTab === 'approved' ? 'active' : ''}`}
                          onClick={() => { setTaskSectionTab('approved'); setStatusColorFilter('all'); }}
                        >
                          <FileCheck size={13} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                          অ্যাপ্রুভড ও সম্পন্ন ({studioApprovedTasks.length})
                        </button>
                      </div>
                    </div>

                    {studioVisibleTasks.length === 0 ? (
                      <div className="soft-box">এই ফিল্টারে কোনো স্টুডিও কাজ পাওয়া যায়নি।</div>
                    ) : (
                      studioVisibleTasks.map(task => {
                        const meta = getStudioMeta(task);
                        const isOpen = !!expandedScripts[task.id];
                        return (
                          <div key={task.id} className={`studio-task-card ${meta.cls}`}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
                              <div style={{ flex: 1, minWidth: 240 }}>
                                <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                                  <input
                                    type="checkbox"
                                    className="chk"
                                    checked={task.completed}
                                    onChange={async () => {
                                      if (task.isFromDb) await toggleTaskStatus(task.rawDbTask, !task.completed ? 'Done' : 'Pending');
                                      else persistStudioTasks(studioTasks.map(st => st.id === task.id ? { ...st, completed: !st.completed, statusState: !st.completed ? 'completed' : undefined } : st));
                                    }}
                                  />
                                  <span style={{ fontWeight: 700, fontSize: 14, color: 'var(--text-strong)', textDecoration: task.completed ? 'line-through' : 'none' }}>
                                    {task.title}
                                  </span>
                                  <span className={`badge ${meta.badge}`}>{meta.label}</span>
                                  <span className="badge gray">{task.assigneeName}</span>

                                  {task.referenceVideoUrl && (
                                    <a href={task.referenceVideoUrl} target="_blank" rel="noreferrer" className="badge blue">
                                      <Film size={11} style={{ verticalAlign: 'middle', marginRight: 3 }} /> রেফারেন্স ↗
                                    </a>
                                  )}

                                  {task.scriptText && (
                                    <button
                                      type="button"
                                      className="btn btn-ghost btn-sm"
                                      onClick={() => setExpandedScripts(prev => ({ ...prev, [task.id]: !prev[task.id] }))}
                                    >
                                      <FileText size={12} /> {isOpen ? 'স্ক্রিপ্ট লুকান ▲' : 'স্ক্রিপ্ট পড়ুন ও কপি করুন ▼'}
                                    </button>
                                  )}
                                </div>

                                {task.notes && (
                                  <p style={{ fontSize: 12.5, color: 'var(--muted)', marginTop: 6 }}>
                                    <strong>নির্দেশনা:</strong> {task.notes}
                                  </p>
                                )}

                                {task.location && (
                                  <div style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>
                                    <MapPin size={12} style={{ verticalAlign: 'middle', marginRight: 4 }} />
                                    {task.location} {task.shootTime ? `• ${task.shootTime}` : ''}
                                  </div>
                                )}

                                {task.scriptText && isOpen && (
                                  <div className="studio-script-box">
                                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                                      <strong style={{ fontSize: 12 }}>সম্পূর্ণ স্ক্রিপ্ট / ভয়েসওভার:</strong>
                                      <button
                                        type="button"
                                        className="btn btn-ghost btn-sm"
                                        onClick={() => handleCopyScriptText(task.id, task.scriptText)}
                                      >
                                        {copiedTaskId === task.id ? <><CheckCheck size={12} color="#15803D" /> কপি হয়েছে!</> : <><Copy size={12} /> কপি করুন</>}
                                      </button>
                                    </div>
                                    <pre className="studio-script-pre">{task.scriptText}</pre>
                                  </div>
                                )}
                              </div>

                              <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                                <span style={{ fontSize: 11.5, color: 'var(--muted)', marginRight: 4 }}>{task.dueDate}</span>
                                {task.completed ? (
                                  <button
                                    type="button"
                                    className="btn btn-pending btn-sm"
                                    onClick={async () => {
                                      if (task.isFromDb) await toggleTaskStatus(task.rawDbTask, 'Pending');
                                      else persistStudioTasks(studioTasks.map(st => st.id === task.id ? { ...st, completed: false, statusState: 'not_done' } : st));
                                    }}
                                  >
                                    <RotateCcw size={12} /> রিভার্ট
                                  </button>
                                ) : (
                                  <button
                                    type="button"
                                    className="btn btn-ghost btn-sm"
                                    onClick={() => {
                                      if (task.isFromDb) toggleTaskStatus(task.rawDbTask, 'Done');
                                      else persistStudioTasks(studioTasks.map(st => st.id === task.id ? { ...st, completed: true, statusState: 'completed' } : st));
                                    }}
                                  >
                                    ✓ সম্পন্ন
                                  </button>
                                )}

                                {!task.isFromDb && (
                                  <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingStudioTask(task)}>
                                    <Pencil size={12} /> এডিট
                                  </button>
                                )}

                                {isBoss && (
                                  <button
                                    type="button"
                                    className="btn-icon-del"
                                    onClick={async () => {
                                      if (task.isFromDb) await deleteTask(task.dbId);
                                      else persistStudioTasks(studioTasks.filter(st => st.id !== task.id));
                                    }}
                                  >
                                    <Trash2 size={14} />
                                  </button>
                                )}
                              </div>
                            </div>
                          </div>
                        );
                      })
                    )}
                  </div>

                  <div className="studio-panel">
                    <div className="card-head">
                      <div>
                        <div className="card-title">প্রোডাকশন ফাইলস ও ডেলিভারেবলস ({filteredStudioFiles.length} টি ফাইল)</div>
                        <div className="card-sub">গুগল ড্রাইভ লিংক ও ফাইল রিভিউ স্ট্যাটাস</div>
                      </div>
                      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                        <input
                          type="text"
                          className="input"
                          style={{ width: 170, padding: '7px 10px', fontSize: 12 }}
                          placeholder="ফাইল খুঁজুন..."
                          value={fileSearch}
                          onChange={e => setFileSearch(e.target.value)}
                        />
                        <select
                          className="input"
                          style={{ width: 140, padding: '7px 10px', fontSize: 12 }}
                          value={fileTypeFilter}
                          onChange={e => setFileTypeFilter(e.target.value)}
                        >
                          <option value="all">সব টাইপ</option>
                          <option value="video">ভিডিও (.mp4)</option>
                          <option value="project">প্রজেক্ট (.prproj)</option>
                          <option value="image">ইমেজ (.psd)</option>
                          <option value="folder">ফোল্ডার</option>
                        </select>
                        <button
                          type="button"
                          className={`subtab ${fileSectionTab === 'pending' ? 'active' : ''}`}
                          onClick={() => setFileSectionTab('pending')}
                        >
                          পেন্ডিং ({pendingStudioFiles.length})
                        </button>
                        <button
                          type="button"
                          className={`subtab ${fileSectionTab === 'approved' ? 'active' : ''}`}
                          onClick={() => setFileSectionTab('approved')}
                        >
                          অ্যাপ্রুভড ({approvedStudioFiles.length})
                        </button>
                      </div>
                    </div>

                    <div className="studio-files-grid">
                      {(fileSectionTab === 'pending' ? pendingStudioFiles : approvedStudioFiles).map(file => (
                        <div key={file.id} className="studio-file-card">
                          <div>
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                              <span style={{ fontWeight: 700, fontSize: 12.5, color: 'var(--text-strong)' }}>{file.fileName}</span>
                              <span className={`badge ${file.status === 'approved' ? 'green' : 'amber'}`}>
                                {file.status === 'approved' ? 'অ্যাপ্রুভড' : 'রিভিউ'}
                              </span>
                            </div>
                            <div style={{ fontSize: 13, fontWeight: 700, marginTop: 6 }}>{file.title}</div>
                            {file.notes && <p style={{ fontSize: 12, color: 'var(--muted)', marginTop: 4 }}>{file.notes}</p>}
                          </div>

                          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, flexWrap: 'wrap', paddingTop: 10, borderTop: '1px solid var(--border)' }}>
                            <span style={{ fontSize: 11, color: 'var(--muted)' }}>{file.ownerName} • {file.uploadedAt}</span>
                            <div style={{ display: 'flex', gap: 6 }}>
                              {isBoss && file.status !== 'approved' && (
                                <button
                                  type="button"
                                  className="btn btn-done btn-sm"
                                  onClick={() => persistStudioFiles(studioFiles.map(sf => sf.id === file.id ? { ...sf, status: 'approved' } : sf))}
                                >
                                  <Check size={12} /> অ্যাপ্রুভ
                                </button>
                              )}
                              {isBoss && file.status === 'approved' && (
                                <button
                                  type="button"
                                  className="btn btn-pending btn-sm"
                                  onClick={() => persistStudioFiles(studioFiles.map(sf => sf.id === file.id ? { ...sf, status: 'ready_for_review' } : sf))}
                                >
                                  <RotateCcw size={12} /> রিভার্ট
                                </button>
                              )}
                              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingStudioFile(file)}>
                                <Pencil size={12} /> এডিট
                              </button>
                              <a href={file.driveUrl} target="_blank" rel="noreferrer" className="btn btn-ghost btn-sm">
                                <ExternalLink size={12} /> ড্রাইভ
                              </a>
                            </div>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              )}

              {/* 4. FACTORY */}
              {activeDeptId === 'factory' && <FactoryManager />}

              {/* 5. FABRIC STOCK */}
              {activeDeptId === 'fabric_stock' && <FabricStock />}

              {/* ORDER MANAGEMENT */}
              {activeDeptId === 'orders' && (
                <div>
                  <PageHeader icon={activeDeptObj.icon} title={activeDeptObj.name} subtitle={activeDeptObj.title} />

                  <div className="grid-kpi">
                    <StatCard tone="blue" icon={ShoppingCart} label={`মোট অর্ডার (${selectedHistoryDate || 'All'})`} value={`${filteredOrders.length} টি`} sub={`Pending: ${ordBy('Pending')} • Confirmed: ${ordBy('Confirmed')}`} />
                    <StatCard tone="indigo" icon={Truck} label="Shipped" value={`${ordBy('Shipped')} টি`} sub={`Delivered: ${ordBy('Delivered')} (${ordSuccessPct}%)`} subHighlight />
                    <StatCard tone="green" icon={Calculator} label="রেভিনিউ (Cancel/Return বাদে)" value={money(ordRevenue)} />
                    <StatCard tone="red" icon={AlertTriangle} label="Cancelled / Returned" value={`${ordBy('Cancelled') + ordBy('Returned')} টি`} />
                  </div>

                  <Card>
                    <CardHeader title="🛒 নতুন অর্ডার এন্ট্রি" subtitle="* চিহ্নিত ঘর আবশ্যক" />
                    <form onSubmit={addOrder} className="form-grid">
                      <Field label="কাস্টমারের নাম *">
                        <input type="text" required className="input" value={orderForm.customer_name} onChange={e => setOrderForm({ ...orderForm, customer_name: e.target.value })} />
                      </Field>
                      <Field label="ফোন নম্বর *">
                        <input type="tel" required className="input" placeholder="01XXXXXXXXX" value={orderForm.phone} onChange={e => setOrderForm({ ...orderForm, phone: e.target.value })} />
                      </Field>
                      <Field label="ঠিকানা">
                        <input type="text" className="input" value={orderForm.address} onChange={e => setOrderForm({ ...orderForm, address: e.target.value })} />
                      </Field>
                      <Field label="প্রোডাক্ট">
                        <input type="text" className="input" placeholder="যেমন: Panjabi Embroidery - L" value={orderForm.product} onChange={e => setOrderForm({ ...orderForm, product: e.target.value })} />
                      </Field>
                      <Field label="পরিমাণ">
                        <input type="number" min="1" className="input" value={orderForm.qty} onChange={e => setOrderForm({ ...orderForm, qty: e.target.value })} />
                      </Field>
                      <Field label="মোট টাকা (৳)">
                        <input type="number" className="input" value={orderForm.amount} onChange={e => setOrderForm({ ...orderForm, amount: e.target.value })} />
                      </Field>
                      <Field label="কুরিয়ার">
                        <select className="input" value={orderForm.courier} onChange={e => setOrderForm({ ...orderForm, courier: e.target.value })}>
                          {COURIERS.map(c => <option key={c} value={c}>{c}</option>)}
                        </select>
                      </Field>
                      <Field label="সোর্স">
                        <select className="input" value={orderForm.source} onChange={e => setOrderForm({ ...orderForm, source: e.target.value })}>
                          {['Facebook', 'Website', 'Call Center', 'Showroom', 'Wholesale'].map(s => <option key={s} value={s}>{s}</option>)}
                        </select>
                      </Field>
                      <Field label="ট্র্যাকিং আইডি">
                        <input type="text" className="input" value={orderForm.tracking_id} onChange={e => setOrderForm({ ...orderForm, tracking_id: e.target.value })} />
                      </Field>
                      <button type="submit" className="btn btn-primary"><Plus size={15} /> অর্ডার যুক্ত করুন</button>
                    </form>
                  </Card>

                  <Card>
                    <CardHeader title={`অর্ডার তালিকা (${selectedHistoryDate || 'All Dates'})`} subtitle={`${filteredOrders.length} টি অর্ডার`} />
                    <div className="table-wrap">
                      <table className="erp-table">
                        <thead>
                          <tr>
                            <th>তারিখ</th><th>কাস্টমার</th><th>ফোন</th><th>প্রোডাক্ট</th>
                            <th className="num">Qty</th><th className="num">টাকা</th>
                            <th>কুরিয়ার</th><th>স্ট্যাটাস</th><th className="ta-right">অ্যাকশন</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredOrders.length === 0 ? (
                            <tr><td colSpan={9} className="empty">এই তারিখে কোনো অর্ডার নেই।</td></tr>
                          ) : filteredOrders.map(o => (
                            <tr key={o.id}>
                              <td style={{ color: 'var(--muted)', fontWeight: 600, fontSize: 12.5 }}>{o.order_date}</td>
                              <td>
                                <div style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{o.customer_name}</div>
                                <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{o.source}</div>
                              </td>
                              <td>
                                {o.phone}
                                {riskyPhones[o.phone] >= 2 && (
                                  <div><span className="badge red">⚠ ঝুঁকি ({riskyPhones[o.phone]})</span></div>
                                )}
                              </td>
                              <td>{o.product}</td>
                              <td className="num">{o.qty}</td>
                              <td className="num" style={{ fontWeight: 700 }}>{money(o.amount)}</td>
                              <td>
                                {o.courier}
                                {o.tracking_id && <div style={{ fontSize: 11.5, color: 'var(--muted)' }}>{o.tracking_id}</div>}
                              </td>
                              <td>
                                <select className="input" style={{ padding: '6px 10px', fontSize: 12.5, fontWeight: 600, width: 130 }}
                                  value={o.status} onChange={e => updateOrderStatus(o, e.target.value)}>
                                  {ORDER_STATUSES.map(s => <option key={s} value={s}>{s}</option>)}
                                </select>
                                <div style={{ marginTop: 4 }}><span className={`badge ${ORDER_TONE[o.status] || 'gray'}`}>{o.status}</span></div>
                              </td>
                              <td className="ta-right">
                                {isBoss && (
                                  <button className="btn-icon-del" onClick={() => deleteOrder(o.id)}><Trash2 size={14} /></button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        {filteredOrders.length > 0 && (
                          <tfoot>
                            <tr>
                              <td colSpan={5}>মোট</td>
                              <td className="num">{money(filteredOrders.reduce((a, o) => a + num(o.amount), 0))}</td>
                              <td colSpan={3} />
                            </tr>
                          </tfoot>
                        )}
                      </table>
                    </div>
                  </Card>
                </div>
              )}

              {/* 6. OTHER DEPARTMENTS */}
              {activeDeptId === 'marketing' && <DigitalMarketing />}
              {activeDeptId === 'manager' && <GeneralManager />}
              {activeDeptId === 'head_sales' && <HeadOfOperation />}
              {activeDeptId === 'senior_accounts' && <SeniorAccounts />}
              {activeDeptId === 'cc_coordinator' && <CallCenterCoordinator />}
              {activeDeptId === 'cc_leader_morning' && <CallCenterLeader shift="Morning" />}
              {activeDeptId === 'cc_leader_evening' && <CallCenterLeader shift="Evening" />}
              {activeDeptId === 'reception' && <ReceptionDesk />}
              {activeDeptId === 'warehouse' && (
                <>
                  <div className="wr-switch">{WH_VIEWS.map(([k, l, Icon]) => <button key={k} type="button" className={whView === k ? 'on' : ''} onClick={() => setWhView(k)}><Icon size={17} /> {l}</button>)}</div>
                  {whView === 'report' ? <WarehouseReport view={repView} onView={setRepView} /> : <WarehouseDesk />}
                </>
              )}
              </SafeArea>
            </>
          )}
        </main>
      </div>

      {/* CREATIVE STUDIO MODAL: ADD TASK */}
      {showAddTaskModal && (
        <div className="studio-modal-backdrop">
          <div className="studio-modal">
            <div className="card-head">
              <div>
                <div className="card-title">স্মার্ট অটোমেশন — নতুন কাজ বুঝিয়ে দিন</div>
                <div className="card-sub">প্রিসেটে ক্লিক করলে রেফারেন্স লিংক, স্ক্রিপ্ট ও সময় অটোমেটিক পূরণ হবে</div>
              </div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddTaskModal(false)}><X size={14} /></button>
            </div>

            <div className="preset-grid">
              <button type="button" className="preset-btn" onClick={() => applyStudioPreset('reels')}>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>📱 রিলস ও শর্টস (৯:১৬)</div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>ভিডিও + স্ক্রিপ্ট অটো</div>
              </button>
              <button type="button" className="preset-btn" onClick={() => applyStudioPreset('voiceover')}>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>🎙️ ভয়েসওভার ও সাউন্ড</div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>পূর্ণ স্ক্রিপ্ট সহ</div>
              </button>
              <button type="button" className="preset-btn" onClick={() => applyStudioPreset('youtube')}>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>📺 ইউটিউব ফুল ভিডিও</div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>আগামী ৭ দিনের ভেতর</div>
              </button>
              <button type="button" className="preset-btn" onClick={() => applyStudioPreset('banner')}>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>🎨 সোশ্যাল ব্যানার সেট</div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>আজকের কাজ</div>
              </button>
              <button type="button" className="preset-btn" onClick={() => applyStudioPreset('shoot_outdoor')}>
                <div style={{ fontWeight: 700, fontSize: 12.5 }}>📹 আউটডোর শুট</div>
                <div style={{ fontSize: 11, color: 'var(--muted)' }}>আজ দুপুর ২:৩০ PM</div>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!newStudioTitle.trim()) return;
                const names = {
                  video_editor: 'ভিডিও এডিটর',
                  designer: 'গ্রাফিক ডিজাইনার',
                  videographer: 'সিনেমাটোগ্রাফার / শুটার'
                };
                const prefix = newStudioAssignee === 'designer' ? '[DESIGN]' : newStudioAssignee === 'videographer' ? '[VIDEOGRAPHER]' : '[VIDEO]';
                await insertTaskToSupabase('creative_it', `${prefix} ${newStudioTitle.trim()}`, 'Pending');
                const item = {
                  id: `st-${Date.now()}`,
                  title: newStudioTitle.trim(),
                  assignee: newStudioAssignee,
                  assigneeName: names[newStudioAssignee] || 'ভিডিও এডিটর',
                  department: newStudioDepartment,
                  deadlineCategory: newStudioCategory,
                  dueDate: newStudioDueDate || 'আজকের ভেতর (Today)',
                  completed: false,
                  referenceVideoUrl: newReferenceVideoUrl.trim() || undefined,
                  scriptText: newScriptText.trim() || undefined,
                  notes: newStudioNotes.trim() || undefined,
                  location: newLocation.trim() || undefined,
                  isUrgent: newIsUrgent
                };
                persistStudioTasks([item, ...studioTasks]);
                setNewStudioTitle('');
                setNewReferenceVideoUrl('');
                setNewScriptText('');
                setNewStudioNotes('');
                setNewLocation('');
                setShowAddTaskModal(false);
                notify('স্টুডিও কাজ যুক্ত হয়েছে ✓', 'ok');
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16 }}
            >
              <Field label="কাজের শিরোনাম *">
                <input type="text" required className="input" value={newStudioTitle} onChange={e => setNewStudioTitle(e.target.value)} placeholder="কাজের নাম লিখুন..." />
              </Field>
              <div className="form-grid">
                <Field label="কাকে দায়িত্ব দিচ্ছেন">
                  <select className="input" value={newStudioAssignee} onChange={e => {
                    const v = e.target.value;
                    setNewStudioAssignee(v);
                    setNewStudioDepartment(v === 'designer' ? 'design' : v === 'videographer' ? 'shoot' : 'video');
                  }}>
                    <option value="video_editor">🎬 ভিডিও এডিটর</option>
                    <option value="designer">🎨 গ্রাফিক ডিজাইনার</option>
                    <option value="videographer">📹 সিনেমাটোগ্রাফার / শুটার</option>
                  </select>
                </Field>
                <Field label="সময়সীমা">
                  <input type="text" className="input" value={newStudioDueDate} onChange={e => setNewStudioDueDate(e.target.value)} placeholder="আজকের ভেতর" />
                </Field>
              </div>
              <Field label="রেফারেন্স ভিডিও লিংক">
                <input type="url" className="input" value={newReferenceVideoUrl} onChange={e => setNewReferenceVideoUrl(e.target.value)} placeholder="https://..." />
              </Field>
              <Field label="স্ক্রিপ্ট বা ভয়েসওভার টেক্সট">
                <textarea rows={4} className="input" value={newScriptText} onChange={e => setNewScriptText(e.target.value)} placeholder="সম্পূর্ণ স্ক্রিপ্ট লিখুন..." />
              </Field>
              <Field label="নির্দেশনা / নোটস">
                <textarea rows={2} className="input" value={newStudioNotes} onChange={e => setNewStudioNotes(e.target.value)} />
              </Field>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12.5 }}>
                <input type="checkbox" checked={newIsUrgent} onChange={e => setNewIsUrgent(e.target.checked)} />
                <span>জরুরি কাজ (Urgent Priority)</span>
              </label>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddTaskModal(false)}>বাতিল</button>
                <button type="submit" className="btn btn-primary">কাজ অ্যাসাইন করুন</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATIVE STUDIO MODAL: EDIT TASK */}
      {editingStudioTask && (
        <div className="studio-modal-backdrop">
          <div className="studio-modal">
            <div className="card-head">
              <div className="card-title">কাজের বিবরণ বা স্ট্যাটাস এডিট করুন</div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingStudioTask(null)}><X size={14} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                persistStudioTasks(studioTasks.map(st => st.id === editingStudioTask.id ? editingStudioTask : st));
                setEditingStudioTask(null);
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <Field label="কাজের শিরোনাম">
                <input type="text" required className="input" value={editingStudioTask.title} onChange={e => setEditingStudioTask({ ...editingStudioTask, title: e.target.value })} />
              </Field>
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                <button type="button" className="btn btn-absent btn-sm" onClick={() => setEditingStudioTask({ ...editingStudioTask, completed: false, statusState: 'not_done' })}>🔴 কাজ হয় নাই</button>
                <button type="button" className="btn btn-pending btn-sm" onClick={() => setEditingStudioTask({ ...editingStudioTask, completed: false, statusState: undefined, isUrgent: true })}>🟡 আজকের কাজ</button>
                <button type="button" className="btn btn-done btn-sm" onClick={() => setEditingStudioTask({ ...editingStudioTask, completed: true, statusState: 'completed' })}>🟢 সম্পন্ন</button>
              </div>
              <Field label="স্ক্রিপ্ট">
                <textarea rows={4} className="input" value={editingStudioTask.scriptText || ''} onChange={e => setEditingStudioTask({ ...editingStudioTask, scriptText: e.target.value })} />
              </Field>
              <Field label="নোটস">
                <textarea rows={2} className="input" value={editingStudioTask.notes || ''} onChange={e => setEditingStudioTask({ ...editingStudioTask, notes: e.target.value })} />
              </Field>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingStudioTask(null)}>বাতিল</button>
                <button type="submit" className="btn btn-primary">পরিবর্তন সেভ করুন</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATIVE STUDIO MODAL: ADD FILE */}
      {showAddFileModal && (
        <div className="studio-modal-backdrop">
          <div className="studio-modal">
            <div className="card-head">
              <div className="card-title">নতুন ডেলিভারেবল বা ড্রাইভ লিংক জমা দিন</div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowAddFileModal(false)}><X size={14} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newFileTitle.trim() || !newFileName.trim()) return;
                const ownerKey = studioRoleFilter === 'all' ? 'video_editor' : studioRoleFilter;
                const ownerMap = { video_editor: 'ভিডিও এডিটর', designer: 'গ্রাফিক ডিজাইনার', videographer: 'সিনেমাটোগ্রাফার / শুটার' };
                const fItem = {
                  id: `sf-${Date.now()}`,
                  title: newFileTitle.trim(),
                  fileName: newFileName.trim(),
                  fileType: newFileType,
                  fileFormat: newFileFormat,
                  fileSize: newFileSize || 'Cloud Link',
                  driveUrl: newDriveUrl || '#',
                  owner: ownerKey,
                  ownerName: ownerMap[ownerKey] || 'ভিডিও এডিটর',
                  status: 'ready_for_review',
                  uploadedAt: 'এখনই আপলোডকৃত',
                  notes: newFileNotes.trim() || undefined
                };
                persistStudioFiles([fItem, ...studioFiles]);
                setNewFileTitle(''); setNewFileName(''); setNewDriveUrl(''); setNewFileNotes('');
                setShowAddFileModal(false);
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <Field label="কাজের শিরোনাম *">
                <input type="text" required className="input" value={newFileTitle} onChange={e => setNewFileTitle(e.target.value)} />
              </Field>
              <Field label="ফাইলের নাম *">
                <input type="text" required className="input" value={newFileName} onChange={e => setNewFileName(e.target.value)} />
              </Field>
              <Field label="গুগল ড্রাইভ লিংক *">
                <input type="url" required className="input" value={newDriveUrl} onChange={e => setNewDriveUrl(e.target.value)} />
              </Field>
              <Field label="নোটস">
                <textarea rows={2} className="input" value={newFileNotes} onChange={e => setNewFileNotes(e.target.value)} />
              </Field>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setShowAddFileModal(false)}>বাতিল</button>
                <button type="submit" className="btn btn-primary">ফাইল জমা দিন</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATIVE STUDIO MODAL: EDIT FILE */}
      {editingStudioFile && (
        <div className="studio-modal-backdrop">
          <div className="studio-modal">
            <div className="card-head">
              <div className="card-title">ফাইল এডিট ও স্ট্যাটাস পরিবর্তন</div>
              <button type="button" className="btn btn-ghost btn-sm" onClick={() => setEditingStudioFile(null)}><X size={14} /></button>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                persistStudioFiles(studioFiles.map(sf => sf.id === editingStudioFile.id ? editingStudioFile : sf));
                setEditingStudioFile(null);
              }}
              style={{ display: 'flex', flexDirection: 'column', gap: 12 }}
            >
              <Field label="ফাইলের শিরোনাম">
                <input type="text" required className="input" value={editingStudioFile.title} onChange={e => setEditingStudioFile({ ...editingStudioFile, title: e.target.value })} />
              </Field>
              <div style={{ display: 'flex', gap: 8 }}>
                <button type="button" className="btn btn-pending btn-sm" onClick={() => setEditingStudioFile({ ...editingStudioFile, status: 'ready_for_review' })}>⏳ রিভিউ</button>
                <button type="button" className="btn btn-done btn-sm" onClick={() => setEditingStudioFile({ ...editingStudioFile, status: 'approved' })}>🏆 অ্যাপ্রুভড</button>
              </div>
              <Field label="ড্রাইভ লিংক">
                <input type="url" required className="input" value={editingStudioFile.driveUrl} onChange={e => setEditingStudioFile({ ...editingStudioFile, driveUrl: e.target.value })} />
              </Field>
              <Field label="নোটস">
                <textarea rows={2} className="input" value={editingStudioFile.notes || ''} onChange={e => setEditingStudioFile({ ...editingStudioFile, notes: e.target.value })} />
              </Field>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8 }}>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingStudioFile(null)}>বাতিল</button>
                <button type="submit" className="btn btn-primary">পরিবর্তন সেভ করুন</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {newVersion && <div className="new-version" role="status"><span>নতুন আপডেট এসেছে • New update</span><button type="button" onClick={() => window.location.reload()}>Reload</button></div>}
      {notice && <div className={`toast ${notice.type}`}>{notice.text}</div>}
      {currentUser && alertList.length > 0 && (
        <div className="x-alert-bg">
          <div className="x-alert">
            <div className="x-alert-icon"><Bell size={26} /></div>
            <div className="x-alert-title">{alertList.length > 1 ? `আপনার কাছে ${alertList.length}টি নতুন কাজ এসেছে` : 'আপনার কাছে নতুন কাজ এসেছে'}</div>
            <div className="x-alert-list">
              {alertList.slice(0, 4).map(t => (
                <div key={t.id} className="x-alert-item">
                  <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 4 }}>
                    <span className="badge indigo">প্রেরক: {USERS.find(u => u.id === t.from)?.name || t.from}</span>
                    {t.prio && <span className={`badge ${t.prio === 'Urgent' ? 'red' : t.prio === 'High' ? 'amber' : 'green'}`}>{t.prio}</span>}
                    {t.due && <span className="badge gray">⏰ {t.due}</span>}
                    {t.to && <span className="badge gray">👤 {t.to}</span>}
                  </div>
                  <div style={{ fontWeight: 700, color: 'var(--text-strong)' }}>{t.text}</div>
                </div>
              ))}
              {alertList.length > 4 && <div className="card-sub" style={{ textAlign: 'center' }}>আরও {alertList.length - 4}টি কাজ…</div>}
            </div>
            <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
              <button type="button" className="btn btn-primary" onClick={() => openTaskFromAlert(alertList)}>✓ দেখেছি — কাজটা খুলুন</button>
              <button type="button" className="btn btn-ghost" onClick={() => setAlertList([])}>পরে দেখবো</button>
            </div>
          </div>
        </div>
      )}
      {currentUser && paletteOpen && (
        <CommandPalette
          items={USERS.filter(u => u.id !== 'orders' && (currentUser.id === 'dashboard' || u.id === currentUser.id))}
          onPick={(id) => { setActiveDeptId(id); setPaletteOpen(false); }}
          onClose={() => setPaletteOpen(false)}
        />
      )}
    </div>
    </ERPContext.Provider>
  );
}