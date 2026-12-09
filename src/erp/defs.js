// Default lists. Every list here can be edited from the UI (stored in the database as config),
// so these are only starting values.

export const GM_STEPS = [
  'Daily Business Overview – পুরো কোম্পানির দৈনিক কার্যক্রম পর্যবেক্ষণ',
  'Sales Target Monitoring – Daily, Weekly ও Monthly Target বনাম Achievement',
  'Department Performance Monitoring – সকল বিভাগের কাজ ও ফলাফল যাচাই',
  'Call Center Monitoring – Call, Message, Order Confirmation ও Sales Performance',
  'Digital Marketing Monitoring – Content, Design, Video ও Campaign Performance',
  'E-Commerce Monitoring – Website Order ও Online Sales পর্যবেক্ষণ',
  'Order Management – Pending, Confirmed, Cancelled ও Delivered Order Review',
  'Employee Performance Evaluation – কর্মী ও Team Leader-এর KPI মূল্যায়ন',
  'Attendance & Leave Management – উপস্থিতি, ছুটি ও Duty Monitoring',
  'Inventory & Stock Monitoring – Stock Balance ও Shortage Review',
  'Warehouse & Delivery Monitoring – Packing, Dispatch ও Delivery Status',
  'Accounts & Financial Review – Income, Expense ও Profit/Loss Monitoring',
  'Customer Complaint Management – Customer Issues ও Escalation সমাধান',
  'Task Assignment & Follow-up – Department-wise Task Assign ও Deadline Monitoring',
  'Approval Management – Leave, Expense ও Operational Approval',
  'Operational Problem Solving – প্রতিষ্ঠানের দৈনন্দিন সমস্যা সমাধান',
  'Weekly & Monthly Performance Review – Business ও Department Analysis',
  'Business Growth Planning – Sales Growth, Cost Control ও Future Business Strategy',
];

export const OPS_STEPS = [
  { name: 'সকল ডিপার্টমেন্টের হাজিরা রিভিউ (Admin রিপোর্ট)', time: '10:30' },
  { name: 'ফ্যাক্টরির আজকের প্রোডাকশন প্ল্যান ও টার্গেট কনফার্ম', time: '11:00' },
  { name: 'কল সেন্টার মর্নিং টিমের সেলস আপডেট চেক', time: '12:00' },
  { name: 'পেন্ডিং অর্ডার, কুরিয়ার ডিসপ্যাচ ও রিটার্ন রিভিউ', time: '12:30' },
  { name: 'ডিজিটাল মার্কেটিং কনটেন্ট ও অ্যাড পারফরম্যান্স চেক', time: '13:00' },
  { name: 'ক্রিয়েটিভ টিমের ডেলিভারেবল স্ট্যাটাস চেক', time: '14:30' },
  { name: 'ফেব্রিক স্টক ও শর্টেজ রিভিউ', time: '15:00' },
  { name: 'ফ্যাক্টরির দুপুর পর্যন্ত প্রোডাকশন আপডেট', time: '15:30' },
  { name: 'শোরুম / হোলসেল সেলস আপডেট', time: '16:00' },
  { name: 'ইভিনিং কল সেন্টার টিম ব্রিফিং', time: '16:30' },
  { name: 'বস/GM-এর দেওয়া কাজের ফলো-আপ', time: '17:00' },
  { name: 'দিনশেষে অপারেশন রিপোর্ট GM ও বসকে পাঠানো', time: '19:00' },
];

export const DM_STEPS = [
  'Digital Marketing Strategy', 'Campaign Management', 'Facebook Page Management',
  'Content Planning', 'Content Performance Analysis', 'Video Production Management',
  'Graphic Design Management', 'Paid Advertising Management', 'Advertisement Budget Control',
  'Audience Targeting', 'Lead Generation', 'Customer Engagement Management',
  'Website Traffic Monitoring', 'Digital Sales Monitoring', 'Competitor Analysis',
  'Brand Awareness Development', 'Digital Team Management', 'Marketing Performance Reporting',
];

export const CC_COORD_STEPS = [
  { name: 'দুই শিফটের টিম লিডারদের হাজিরা রিপোর্ট নেওয়া', time: '09:15' },
  { name: 'আগের দিনের পেন্ডিং অর্ডার বুঝে নেওয়া ও বিতরণ', time: '09:30' },
  { name: 'আজকের সেলস টার্গেট টিম অনুযায়ী ভাগ করা', time: '09:45' },
  { name: 'অর্ডার কনফার্মেশন ও ভেরিফিকেশন চেক', time: '10:30' },
  { name: 'পেজ ইনবক্স / কমেন্ট রেসপন্স টাইম চেক', time: '11:00' },
  { name: 'মর্নিং টিমের ১ম সেলস আপডেট', time: '12:00' },
  { name: 'ক্যানসেল ও রিটার্ন অর্ডারের কারণ রিভিউ', time: '13:00' },
  { name: 'কুরিয়ার এন্ট্রি ও ট্র্যাকিং যাচাই', time: '14:00' },
  { name: 'মর্নিং টিমের ২য় সেলস আপডেট', time: '15:00' },
  { name: 'ইভিনিং টিম ব্রিফিং ও হ্যান্ডওভার', time: '15:30' },
  { name: 'কাস্টমার কমপ্লেইন ও এসকেলেশন সমাধান', time: '16:30' },
  { name: 'এজেন্ট পারফরম্যান্স ও কল কোয়ালিটি রিভিউ', time: '18:00' },
  { name: 'ইভিনিং টিমের সেলস আপডেট', time: '20:00' },
  { name: 'দিনের মোট সেলস হিসাব মিলানো (প্ল্যাটফর্ম অনুযায়ী)', time: '22:00' },
  { name: 'দৈনিক সেলস রিপোর্ট GM ও বসকে পাঠানো', time: '22:30' },
];

export const CC_MORNING_STEPS = [
  { name: 'টিম হাজিরা ও শিফট চেক', time: '09:00' },
  { name: 'আগের দিনের পেন্ডিং ও ফলো-আপ লিস্ট বিতরণ', time: '09:15' },
  { name: 'প্রত্যেক এজেন্টের আজকের টার্গেট সেট', time: '09:30' },
  { name: 'পেজ ইনবক্স ও কমেন্ট রেসপন্স চেক', time: '10:00' },
  { name: 'অর্ডার কনফার্মেশন কল মনিটর', time: '10:30' },
  { name: '১ম আওয়ারলি সেলস আপডেট', time: '11:00' },
  { name: '২য় আওয়ারলি সেলস আপডেট', time: '12:00' },
  { name: 'ক্যানসেল / রিটার্ন কারণ রিভিউ', time: '12:30' },
  { name: 'লাঞ্চ ব্রেক রোটেশন নিশ্চিত করা', time: '13:00' },
  { name: '৩য় আওয়ারলি সেলস আপডেট', time: '14:00' },
  { name: 'কল কোয়ালিটি চেক ও এজেন্ট কোচিং', time: '14:30' },
  { name: 'নো-রেসপন্স কাস্টমার রি-কল', time: '15:00' },
  { name: 'কুরিয়ার এন্ট্রি ও ট্র্যাকিং যাচাই', time: '15:30' },
  { name: 'টার্গেট বনাম অ্যাচিভমেন্ট রিভিউ', time: '16:30' },
  { name: 'কোঅর্ডিনেটরকে দৈনিক রিপোর্ট ও হ্যান্ডওভার', time: '17:00' },
];

export const CC_EVENING_STEPS = [
  { name: 'টিম হাজিরা ও শিফট চেক', time: '15:00' },
  { name: 'মর্নিং টিমের হ্যান্ডওভার বুঝে নেওয়া', time: '15:15' },
  { name: 'প্রত্যেক এজেন্টের শিফট টার্গেট সেট', time: '15:30' },
  { name: 'পেজ ইনবক্স ও কমেন্ট রেসপন্স চেক', time: '16:00' },
  { name: 'অর্ডার কনফার্মেশন কল মনিটর', time: '16:30' },
  { name: '১ম আওয়ারলি সেলস আপডেট', time: '17:00' },
  { name: '২য় আওয়ারলি সেলস আপডেট', time: '18:00' },
  { name: 'ক্যানসেল / রিটার্ন কারণ রিভিউ', time: '18:30' },
  { name: 'ব্রেক রোটেশন নিশ্চিত করা', time: '19:00' },
  { name: '৩য় আওয়ারলি সেলস আপডেট', time: '20:00' },
  { name: 'কল কোয়ালিটি চেক ও এজেন্ট কোচিং', time: '20:30' },
  { name: 'নো-রেসপন্স কাস্টমার রি-কল', time: '21:00' },
  { name: 'কুরিয়ার এন্ট্রি ও ট্র্যাকিং যাচাই', time: '21:30' },
  { name: 'টার্গেট বনাম অ্যাচিভমেন্ট রিভিউ', time: '22:00' },
  { name: 'কোঅর্ডিনেটরকে দৈনিক রিপোর্ট', time: '22:30' },
];

export const ADMIN_STEPS = [
  { name: 'হেড অফিস ও শপের হাজিরা নেওয়া ও সেভ করা', time: '10:30' },
  { name: 'ফ্যাক্টরি হাজিরা সামারি সংগ্রহ', time: '11:00' },
  { name: 'লেট ও অনুপস্থিত স্টাফদের কারণ জানা', time: '11:30' },
  { name: 'ছুটির আবেদন যাচাই ও GM-কে পাঠানো', time: '12:00' },
  { name: 'অফিস পরিচ্ছন্নতা ও সাপ্লাই চেক', time: '12:30' },
  { name: 'ইউটিলিটি (বিদ্যুৎ, ইন্টারনেট, পানি) সমস্যা চেক', time: '14:00' },
  { name: 'অ্যাসেট / মেইনটেন্যান্স রিকোয়েস্ট ফলো-আপ', time: '15:00' },
  { name: 'রিকুইজিশন অনুযায়ী কেনাকাটা সমন্বয়', time: '16:00' },
  { name: 'নোটিশ / অফিস অর্ডার প্রচার', time: '17:00' },
  { name: 'দিনশেষে অ্যাডমিন রিপোর্ট GM-কে পাঠানো', time: '19:00' },
];

export const RECEPTION_STEPS = [
  { name: 'অফিস খোলা ও রিসেপশন প্রস্তুত', time: '09:30' },
  { name: 'ভিজিটর রেজিস্টার আপডেট', time: '' },
  { name: 'কুরিয়ার / পার্সেল রিসিভ ও হ্যান্ডওভার', time: '' },
  { name: 'স্টাফ আউট/ইন মুভমেন্ট রেজিস্টার আপডেট', time: '' },
  { name: 'মিটিং / অ্যাপয়েন্টমেন্ট রিমাইন্ডার', time: '' },
  { name: 'দিনশেষে রিসেপশন রিপোর্ট', time: '19:00' },
];

export const ACCOUNTS_STEPS = [
  { name: 'ক্যাশ ইন / ক্যাশ আউট মিলানো', time: '11:00' },
  { name: 'কুরিয়ার পেমেন্ট ও রিটার্ন রিপোর্ট আপডেট', time: '12:00' },
  { name: 'ভেন্ডর বিল ও পেমেন্ট এন্ট্রি', time: '14:00' },
  { name: 'ফ্যাক্টরি খরচ এন্ট্রি', time: '15:00' },
  { name: 'দৈনিক খরচ ভাউচার যাচাই', time: '17:00' },
  { name: 'দিনশেষে ক্যাশ ব্যালেন্স রিপোর্ট বসকে পাঠানো', time: '19:00' },
];

// scope -> where each department's checklist lives (used by Executive / GM / Ops to show progress)
export const FOLLOWUP_DEFS = {
  admin: { scope: 'admin', key: 'fu_admin', defaults: ADMIN_STEPS },
  manager: { scope: 'gm', key: 'fu_gm', defaults: GM_STEPS },
  head_sales: { scope: 'ops', key: 'fu_ops', defaults: OPS_STEPS },
  marketing: { scope: 'dm', key: 'fu_dm', defaults: DM_STEPS },
  cc_coordinator: { scope: 'cc_coord', key: 'fu_cc_coord', defaults: CC_COORD_STEPS },
  cc_leader_morning: { scope: 'cc_morning', key: 'fu_cc_morning', defaults: CC_MORNING_STEPS },
  cc_leader_evening: { scope: 'cc_evening', key: 'fu_cc_evening', defaults: CC_EVENING_STEPS },
  reception: { scope: 'reception', key: 'fu_reception', defaults: RECEPTION_STEPS },
  senior_accounts: { scope: 'accounts', key: 'fu_accounts', defaults: ACCOUNTS_STEPS },
};

export const SALES_PLATFORMS = ['Facebook Page', 'WhatsApp', 'Website', 'Instagram', 'TikTok', 'Phone Call', 'Showroom', 'Daraz', 'Wholesale'];
export const MORNING_AGENTS = ['Rakib', 'Raheli Jinnat', 'Shirin', 'Faria', 'Arif', 'Tania', 'Sanjana', 'Farzana', 'Jakir', 'Shanta Moni', 'Samir', 'Eram', 'Shuvro'];
export const EVENING_AGENTS = ['Agent 1', 'Agent 2', 'Agent 3', 'Agent 4'];

export const MOVE_PURPOSES = ['আউটডোর কাজ', 'ক্লাস', 'ব্রেক', 'লাঞ্চ', 'নামাজ', 'ব্যাংক', 'মিটিং (বাইরে)', 'ডেলিভারি', 'ব্যক্তিগত', 'অন্যান্য'];
export const VISITOR_TYPES = ['গেস্ট', 'বসের আত্মীয়', 'কাস্টমার', 'ভেন্ডর / সাপ্লায়ার', 'চাকরিপ্রার্থী', 'কুরিয়ার', 'অন্যান্য'];

export const SW_CATS = [
  'Panjabi Embroidery', 'Panjabi Screen Print', 'Sublimation Panjabi', 'Kameez Screen Print',
  'Kameez Sublimation', 'Half Shirt', 'Dhoti', 'Bomber Jacket', 'Maggi Hoodies',
  'Long Sleeve T-Shirt', 'Winter Jacket', 'Sweat Shirt', 'Tank Top', 'Others',
];
export const SR_CATS = ['Jacket Tracksuit', 'Hoodies Tracksuit', 'Maggi Tracksuit', 'Summer Tracksuit', 'Jacket', 'Hoodies', 'Polo', 'Trouser'];

export const STORE_ITEM_TYPES = ['Finished Goods', 'Accessories (বোতাম/সুতা/লেবেল)', 'Packaging', 'Fabric Cut Piece', 'Machine Parts', 'Others'];

export const FABRIC_CATEGORIES = ['Panjabi', 'Kameez', 'Shirt', 'Dhoti', 'Jacket', 'Hoodies', 'T-Shirt', 'Tracksuit', 'Trouser', 'Others'];
export const FABRIC_UNITS = ['গজ', 'মিটার', 'কেজি', 'থান'];

export const INCOME_CATS = ['কুরিয়ার ডেলিভারি পেমেন্ট', 'শোরুম ক্যাশ সেল', 'হোলসেল পেমেন্ট', 'অনলাইন পেমেন্ট (bKash/Nagad)', 'অন্যান্য আয়'];
export const EXPENSE_CATS = [
  'স্যালারি', 'ভেন্ডর পেমেন্ট', 'ফ্যাক্টরি কারেন্ট বিল', 'ফ্যাক্টরি খরচ', 'অফিস ভাড়া', 'ফ্যাক্টরি ভাড়া', 'শোরুম ভাড়া',
  'ইউটিলিটি বিল', 'কুরিয়ার চার্জ', 'মার্কেটিং / অ্যাড', 'ফেব্রিক ক্রয়', 'এক্সেসরিজ ক্রয়', 'পরিবহন', 'অফিস খরচ', 'আপ্যায়ন', 'মেইনটেন্যান্স', 'অন্যান্য খরচ',
];
export const COURIERS = ['Pathao', 'SteadFast', 'RedX', 'Paperfly', 'Sundarban', 'Other'];
export const PAY_METHODS = ['Cash', 'Bank', 'bKash', 'Nagad', 'Cheque'];

export const DM_PLATFORMS = ['Facebook', 'Instagram', 'TikTok', 'YouTube', 'Website', 'WhatsApp'];
export const CONTENT_TYPES = ['Reels / Video', 'Photo Post', 'Carousel', 'Story', 'Live', 'Blog / Website'];
export const CONTENT_STATUSES = ['Planned', 'In Design', 'Ready', 'Published', 'Cancelled'];
export const AD_OBJECTIVES = ['Sales / Conversion', 'Messages', 'Engagement', 'Traffic', 'Reach / Awareness', 'Video Views', 'Leads'];

export const LEAVE_TYPES = ['ক্যাজুয়াল লিভ', 'সিক লিভ', 'বার্ষিক ছুটি', 'জরুরি ছুটি', 'বিনা বেতনে ছুটি'];
export const ADMIN_REQ_STATUS = ['Pending', 'Approved', 'Rejected'];
