import type { UserSession } from "./types";

export const DEMO_PASSWORD = "crystal2026";

export const MANAGER_ACCOUNT: UserSession = {
  role: "manager",
  id: "mgr-01",
  name: "Rajeshwari Sen",
  email: "manager@crystalgroup.in",
  title: "Team Manager",
};

export const EMPLOYEE_ACCOUNTS: UserSession[] = [
  { role: "employee", id: "emp-01", name: "Rohan Kulkarni",      email: "rohan@crystalgroup.in",     title: "Backend Engineer" },
  { role: "employee", id: "emp-02", name: "Meera Nair",          email: "meera@crystalgroup.in",     title: "Frontend Engineer" },
  { role: "employee", id: "emp-03", name: "Vikram Deshmukh",     email: "vikram@crystalgroup.in",    title: "Full-Stack Engineer" },
  { role: "employee", id: "emp-04", name: "Ananya Iyer",         email: "ananya@crystalgroup.in",    title: "QA Engineer" },
  { role: "employee", id: "emp-05", name: "Karthik Subramanian", email: "karthik@crystalgroup.in",   title: "DevOps Engineer" },
  { role: "employee", id: "emp-06", name: "Aakash Gupta",        email: "aakash@crystalgroup.in",    title: "Data Analyst" },
  { role: "employee", id: "emp-07", name: "Sneha Joshi",         email: "sneha@crystalgroup.in",     title: "Product Designer" },
  { role: "employee", id: "emp-08", name: "Devansh Malhotra",    email: "devansh@crystalgroup.in",   title: "UI Designer" },
  { role: "employee", id: "emp-09", name: "Tanvi Gokhale",       email: "tanvi@crystalgroup.in",     title: "Brand & Visual Designer" },
  { role: "employee", id: "emp-10", name: "Shruti Bhatia",       email: "shruti@crystalgroup.in",    title: "Technical Writer" },
  { role: "employee", id: "emp-11", name: "Arjun Verma",         email: "arjun@crystalgroup.in",     title: "Operations Coordinator" },
  { role: "employee", id: "emp-12", name: "Pooja Sharma",        email: "pooja@crystalgroup.in",     title: "Supply Chain Analyst" },
  { role: "employee", id: "emp-13", name: "Nikhil Bansal",       email: "nikhil@crystalgroup.in",    title: "Finance & Payroll Associate" },
  { role: "employee", id: "emp-14", name: "Ritika Kapoor",       email: "ritika@crystalgroup.in",    title: "Office & People Ops" },
  { role: "employee", id: "emp-15", name: "Siddharth Menon",     email: "siddharth@crystalgroup.in", title: "Logistics Lead" },
  { role: "employee", id: "emp-16", name: "Komal Agarwal",       email: "komal@crystalgroup.in",     title: "Account Executive" },
  { role: "employee", id: "emp-17", name: "Harshvardhan Rao",    email: "harsh@crystalgroup.in",     title: "Customer Success Specialist" },
  { role: "employee", id: "emp-18", name: "Neha Chatterjee",     email: "neha@crystalgroup.in",      title: "Support Engineer" },
  { role: "employee", id: "emp-19", name: "Pranav Tiwari",       email: "pranav@crystalgroup.in",    title: "Partnerships Associate" },
  { role: "employee", id: "emp-20", name: "Divya Krishnan",      email: "divya@crystalgroup.in",     title: "Onboarding Specialist" },
];

export const ALL_ACCOUNTS: UserSession[] = [MANAGER_ACCOUNT, ...EMPLOYEE_ACCOUNTS];

export function authenticateUser(email: string, password: string): UserSession | null {
  const normalized = email.trim().toLowerCase();
  if (password.trim() !== DEMO_PASSWORD) return null;
  return ALL_ACCOUNTS.find((u) => u.email.toLowerCase() === normalized) ?? null;
}
