import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
  Heart,
  Stethoscope,
  Users,
  Shield,
  ArrowRight,
  Clock,
  FileText,
  Bell,
  Calendar,
  Mail,
  Phone,
  Home,
  Layout,
  ShieldCheck,
  Plus,
  CheckCircle,
  X,
  Search,
  Pill,
  Droplet,
  Brain,
  HeartPulse,
  Activity,
} from 'lucide-react';

export default function Landing() {
  const { user, loading } = useAuth();
  const navigate = useNavigate();
  const [hoveredCard, setHoveredCard] = useState(null);

  useEffect(() => {
    if (!loading && user) {
      navigate(
        user.userType === 'household'
          ? '/dashboard/family'
          : user.userType === 'doctor'
          ? '/dashboard/doctor'
          : '/dashboard/nurse'
      );
    }
  }, [loading, user, navigate]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-white">
        <div className="flex flex-col items-center gap-4">
          <div className="w-10 h-10 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600 font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white text-gray-900 font-sans antialiased selection:bg-dawa-100 selection:text-dawa-600">
      {/* ============ Navigation Bar ============ */}
      <nav className="bg-white/80 backdrop-blur-md border-b border-gray-100 sticky top-0 z-50">
        <div className="max-w-7xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between">
            <Link
              to="/"
              className="flex items-center gap-2 cursor-pointer"
              onClick={(e) => {
                e.preventDefault();
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }}
            >
              <div className="w-11 h-11 bg-gradient-to-br from-dawa-500 to-teal-500 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-dawa-200">
                <Heart className="w-6 h-6" />
              </div>
              <span className="font-bold text-dawa-900 text-xl tracking-tight">Dawai Saathi</span>
            </Link>

            <div className="hidden md:flex items-center gap-8 text-sm font-medium">
              <Link
                to="#features"
                className="text-gray-600 hover:text-dawa-600 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                Features
              </Link>
              <Link
                to="#how-it-works"
                className="text-gray-600 hover:text-dawa-600 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                How It Works
              </Link>
              <Link
                to="#about"
                className="text-gray-600 hover:text-dawa-600 transition-colors"
                onClick={(e) => {
                  e.preventDefault();
                  document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
                }}
              >
                About
              </Link>
            </div>

            <div className="flex items-center gap-4">
              <Link
                to="/login"
                className="text-sm font-medium text-gray-600 hover:text-dawa-600 transition-colors whitespace-nowrap"
              >
                Log In
              </Link>
              <Link
                to="/register?type=household"
                className="px-6 py-3 bg-dawa-600 hover:bg-dawa-700 text-white rounded-xl font-semibold transition-colors shadow-lg hover:shadow-xl hover:-translate-y-1 whitespace-nowrap"
              >
                Get Started
              </Link>
            </div>

            <button
              className="md:hidden p-2 text-gray-600 hover:text-dawa-600"
              aria-label="Menu"
            >
              <X className="w-6 h-6" />
            </button>
          </div>
        </div>
      </nav>

      {/* ============ Hero Section ============ */}
      <header className="max-w-7xl mx-auto px-6 py-12 lg:py-28 text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-dawa-100 bg-dawa-50 text-dawa-600 text-xs font-semibold mb-8 uppercase tracking-wider">
          <Heart className="w-4 h-4" />
          Family Medicine Management
        </div>
        <div className="max-w-3xl mx-auto">
          <h1 className="text-5xl lg:text-7xl font-bold text-gray-900 mb-6 leading-tight">
            Taking Care of Health<br />
            <span className="bg-gradient-to-r from-dawa-500 to-teal-500 bg-clip-text text-transparent">
              Starts Here.
            </span>
          </h1>
          <p className="text-lg lg:text-xl text-gray-600 mb-10 leading-relaxed max-w-2xl">
            One simple platform to manage medicines, organise family healthcare
            and support better patient care.
          </p>

          <div className="flex flex-col sm:flex-row gap-4 justify-center mb-12">
            <Link
              to="/register?type=household"
              className="flex-1 flex items-center justify-center gap-2 px-8 py-4 bg-dawa-600 hover:bg-dawa-700 text-white rounded-2xl font-semibold text-lg transition-all shadow-lg hover:shadow-xl hover:-translate-y-1"
            >
              <ArrowRight className="w-5 h-5" />
              Get Started
            </Link>
            <Link
              to="/login"
              className="flex-1 flex items-center justify-center gap-2 px-8 py-4 bg-white hover:bg-gray-50 text-gray-700 border border-gray-200 rounded-2xl font-semibold text-lg transition-colors whitespace-nowrap"
            >
              Log In
            </Link>
          </div>

          {/* Highlights */}
          <div className="flex flex-col sm:flex-row justify-center gap-6 max-w-2xl mx-auto opacity-90">
            <HighlightIcon icon={<Clock className="w-5 h-5 text-dawa-600" />} text="Smart Medicine Reminders" />
            <span className="w-px h-4 bg-gray-200 self-center mx-2 sm:mx-4" />
            <HighlightIcon icon={<Users className="w-5 h-5 text-dawa-600" />} text="Family Health Management" />
            <span className="w-px h-4 bg-gray-200 self-center mx-2 sm:mx-4" />
            <HighlightIcon icon={<ShieldCheck className="w-5 h-5 text-green-600" />} text="Caregiver Support" />
          </div>
        </div>

        {/* Hero Visual */}
        <div className="mt-16 lg:mt-0 relative max-w-4xl mx-auto">
          <HeroVisual />
        </div>
      </header>

      {/* ============ User Selection Section ============ */}
      <section id="user-selection" className="py-16 lg:py-24 bg-gray-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
              How would you like to use Dawai Saathi?
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
              Choose the experience that best suits your needs.
            </p>
          </div>

          <div className="grid md:grid-cols-2 gap-8">
            {/* Card 1: For My Family */}
            <Link
              to="/register?type=household"
              className="group relative p-8 rounded-3xl border-2 border-gray-100 bg-white hover:border-dawa-200 hover:shadow-2xl transition-all cursor-pointer hover:-translate-y-2"
            >
              <div className="w-16 h-16 bg-blue-50 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-dawa-100 transition-colors">
                <Users className="w-8 h-8 text-blue-600 group-hover:text-dawa-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">For My Family</h3>
              <p className="text-gray-600 mb-6 leading-relaxed">
                Manage medicines, track schedules and take care of your loved ones — mother,
                father, grandmother, grandfather, children, and yourself. All in one place.
              </p>
              <div className="space-y-3 mb-8">
                <FeatureRow icon={<Plus className="w-4 h-4 text-dawa-600" />} text="Add family members" />
                <FeatureRow icon={<Calendar className="w-4 h-4 text-dawa-600" />} text="Manage medicine schedules" />
                <FeatureRow icon={<FileText className="w-4 h-4 text-dawa-600" />} text="Scan prescriptions" />
                <FeatureRow icon={<Bell className="w-4 h-4 text-red-500" />} text="Missed-dose alerts" />
              </div>
              <div className="flex items-center gap-2 w-full">
                <ArrowRight className="w-4 h-4 text-dawa-600 group-hover:translate-x-1 transition-transform" />
                <span className="text-dawa-600 font-semibold">Continue as Family</span>
              </div>
            </Link>

            {/* Card 2: For Healthcare Professionals */}
            <Link
              to="/register?type=doctor"
              className="group relative p-8 rounded-3xl border-2 border-gray-100 bg-white hover:border-dawa-200 hover:shadow-2xl transition-all cursor-pointer hover:-translate-y-2"
            >
              <div className="w-16 h-16 bg-purple-50 rounded-2xl flex items-center justify-center mb-6 group-hover:bg-dawa-100 transition-colors">
                <Stethoscope className="w-8 h-8 text-purple-600 group-hover:text-dawa-600" />
              </div>
              <h3 className="text-xl font-bold text-gray-900 mb-3">For Healthcare Professionals</h3>
              <p className="text-gray-600 mb-6 leading-relaxed">
                Simplify patient medication management and coordinate healthcare teams.
                Doctors, nurses, and hospital administrators welcome.
              </p>
              <div className="space-y-3 mb-8">
                <FeatureRow icon={<Users className="w-4 h-4 text-dawa-600" />} text="Manage authorised patients" />
                <FeatureRow icon={<Calendar className="w-4 h-4 text-dawa-600" />} text="Review medication schedules" />
                <FeatureRow icon={<ShieldCheck className="w-4 h-4 text-dawa-600" />} text="Monitor dose adherence" />
                <FeatureRow icon={<Phone className="w-4 h-4 text-dawa-600" />} text="Coordinate patient care" />
              </div>
              <div className="flex items-center gap-2 w-full">
                <ArrowRight className="w-4 h-4 text-dawa-600 group-hover:translate-x-1 transition-transform" />
                <span className="text-dawa-600 font-semibold">Continue as Healthcare Professional</span>
              </div>
            </Link>
          </div>
        </div>
      </section>

      {/* ============ Features Section ============ */}
      <section id="features" className="py-16 lg:py-24 bg-white">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
              Everything you need to manage family health
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
              From scanning prescriptions to missed-dose escalation, Dawai Saathi handles
              the complexity so you can focus on care.
            </p>
          </div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            <FeatureCard
              icon={<Clock className="w-6 h-6 text-dawa-600" />}
              title="Smart Medicine Reminders"
              description="Get notified when it's time to take medicine. Missed doses automatically alert your caregiver."
            />
            <FeatureCard
              icon={<FileText className="w-6 h-6 text-dawa-600" />}
              title="Prescription Scanning"
              description="Upload a photo of any medicine strip or prescription. AI extracts the name, strength, ingredients, and timing."
            />
            <FeatureCard
              icon={<Users className="w-6 h-6 text-dawa-600" />}
              title="Family Member Management"
              description="Add mother, father, grandmother, grandfather, and children to one care circle with per-member schedules."
            />
            <FeatureCard
              icon={<Bell className="w-6 h-6 text-red-500" />}
              title="Missed Dose Alerts"
              description="If a dose isn't confirmed within 30 minutes, Dawai Saathi escalates to the family caregiver via email or SMS."
            />
          </div>
        </div>
      </section>

      {/* ============ How It Works Section ============ */}
      <section id="how-it-works" className="py-16 lg:py-24 bg-dawa-50">
        <div className="max-w-7xl mx-auto px-6">
          <div className="text-center mb-16">
            <h2 className="text-3xl lg:text-4xl font-bold text-gray-900 mb-4">
              How it works
            </h2>
            <p className="text-lg text-gray-600 max-w-2xl mx-auto leading-relaxed">
              Three simple steps to organised family medicine management.
            </p>
          </div>

          <div className="grid md:grid-cols-3 gap-8">
            <StepCard
              number="01"
              title="Create your account"
              description="Register as a family or healthcare professional. Add your household or organisation details in minutes."
              icon={<Home className="w-5 h-5 text-dawa-600" />}
            />
            <StepCard
              number="02"
              title="Add family members or patients"
              description="Add family members as a household, or register patients as a healthcare professional. Scan prescriptions to auto-extract medicine details."
              icon={<Users className="w-5 h-5 text-dawa-600" />}
            />
            <StepCard
              number="03"
              title="Manage medicines and stay updated"
              description="View daily schedules, mark doses as taken, receive reminders, and get alerted when doses are missed. Elders can listen to schedules read aloud."
              icon={<Calendar className="w-5 h-5 text-dawa-600" />}
            />
          </div>
        </div>
      </section>

      {/* ============ CTA Section ============ */}
      <section className="py-16 lg:py-24 bg-dawa-600">
        <div className="max-w-7xl mx-auto px-6">
          <div className="bg-white/10 backdrop-blur-sm rounded-3xl p-10 lg:p-16 border border-white/20 text-center">
            <h2 className="text-3xl lg:text-4xl font-bold text-white mb-4">
              Ready to simplify family health?
            </h2>
            <p className="text-lg text-dawa-100 mb-10 max-w-2xl mx-auto leading-relaxed">
              Join thousands of families and healthcare professionals managing medicines
              with confidence.
            </p>
            <div className="flex flex-col sm:flex-row gap-4 justify-center">
              <Link
                to="/register?type=household"
                className="flex-1 flex items-center justify-center gap-2 px-8 py-4 bg-dawa-600 hover:bg-dawa-700 text-white rounded-2xl font-semibold text-lg transition-colors shadow-lg hover:shadow-xl"
              >
                <ArrowRight className="w-5 h-5" />
                Get Started Free
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* ============ Footer ============ */}
      <footer id="about" className="bg-gray-900 text-gray-300 py-12 border-t border-gray-800">
        <div className="max-w-7xl mx-auto px-6">
          <div className="grid md:grid-cols-4 gap-8 mb-10">
            <div className="col-span-1 md:col-span-2">
              <div className="flex items-center gap-2 mb-4">
                <div className="w-9 h-9 bg-dawa-600 rounded-xl flex items-center justify-center text-white font-bold">
                  <Heart className="w-5 h-5" />
                </div>
                <span className="font-bold text-white text-lg tracking-tight">Dawai Saathi</span>
              </div>
              <p className="text-sm text-gray-400 max-w-xs leading-relaxed mb-6">
                A reminder and organiser for family medicine management. Not medical advice —
                always consult a doctor or pharmacist before combining medicines.
              </p>
              <div className="flex gap-4">
                <a href="#" className="text-gray-400 hover:text-white transition-colors">
                  <Mail className="w-5 h-5" />
                </a>
                <a href="#" className="text-gray-400 hover:text-white transition-colors">
                  <Phone className="w-5 h-5" />
                </a>
              </div>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4">Product</h4>
              <ul className="space-y-3 text-sm">
                <li>
                  <Link
                    to="#features"
                    className="text-gray-400 hover:text-white transition-colors"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('features')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    Features
                  </Link>
                </li>
                <li>
                  <Link
                    to="#how-it-works"
                    className="text-gray-400 hover:text-white transition-colors"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('how-it-works')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    How It Works
                  </Link>
                </li>
                <li>
                  <Link
                    to="#about"
                    className="text-gray-400 hover:text-white transition-colors"
                    onClick={(e) => {
                      e.preventDefault();
                      document.getElementById('about')?.scrollIntoView({ behavior: 'smooth' });
                    }}
                  >
                    About
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h4 className="text-white font-semibold mb-4">Company</h4>
              <ul className="space-y-3 text-sm">
                <li>
                  <a href="#" className="text-gray-400 hover:text-white transition-colors">
                    Contact
                  </a>
                </li>
                <li>
                  <a href="#" className="text-gray-400 hover:text-white transition-colors">
                    Privacy Policy
                  </a>
                </li>
                <li>
                  <a href="#" className="text-gray-400 hover:text-white transition-colors">
                    Terms and Conditions
                  </a>
                </li>
              </ul>
            </div>
          </div>

          <div className="border-t border-gray-800 pt-8 flex flex-col md:flex-row justify-between items-center text-xs text-gray-500">
            <p>© {new Date().getFullYear()} Dawai Saathi. All rights reserved.</p>
            <p className="text-gray-500">
              Dawai Saathi is a reminder and organiser only — not medical advice. Always consult a doctor or pharmacist before combining medicines.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}

function HighlightIcon({ icon, text }) {
  return (
    <div className="flex items-center gap-2">
      {icon}
      <span className="text-sm text-gray-600 font-medium">{text}</span>
    </div>
  );
}

function FeatureRow({ icon, text }) {
  return (
    <div className="flex items-center gap-3 text-sm text-gray-600">
      {icon}
      <span>{text}</span>
    </div>
  );
}

function FeatureCard({ icon, title, description }) {
  return (
    <div className="p-8 rounded-2xl border border-gray-100 bg-white hover:border-dawa-100 hover:shadow-lg transition-colors">
      <div className="w-12 h-12 bg-dawa-100 rounded-xl flex items-center justify-center mb-6">
        {icon}
      </div>
      <h3 className="font-bold text-gray-900 mb-3">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
    </div>
  );
}

function StepCard({ number, title, description, icon }) {
  return (
    <div className="p-8 rounded-2xl border border-gray-100 bg-white hover:border-dawa-100 hover:shadow-lg transition-colors flex flex-col gap-4">
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-full bg-dawa-50 flex items-center justify-center text-dawa-600 font-bold text-lg">
          {number}
        </div>
        {icon}
      </div>
      <h3 className="font-bold text-gray-900">{title}</h3>
      <p className="text-sm text-gray-600 leading-relaxed">{description}</p>
    </div>
  );
}

function HeroVisual() {
  return (
    <div className="relative max-w-4xl mx-auto group">
      {/* Mock phone/dashboard card */}
      <div className="relative w-full h-[560px] bg-white rounded-3xl shadow-2xl border border-gray-100 overflow-hidden">
        {/* Header bar */}
        <div className="h-16 bg-gray-50 border-b border-gray-100 px-6 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 bg-gray-200 rounded-full" />
            <div className="w-5 h-5 bg-gray-200 rounded-full" />
            <div className="w-5 h-5 bg-gray-200 rounded-full" />
          </div>
          <div className="w-6 h-6 bg-dawa-600 rounded-full flex items-center justify-center text-white text-xs">
            <Bell className="w-3 h-3" />
          </div>
        </div>

        {/* Welcome section */}
        <div className="p-6">
          <div className="flex items-center gap-3 mb-6">
            <div className="w-12 h-12 rounded-full bg-blue-50 flex items-center justify-center text-blue-600">
              <Users className="w-6 h-6" />
            </div>
            <div>
              <p className="text-xs text-gray-500">Good morning,</p>
              <p className="font-semibold text-gray-900">Sharma Family</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4 mb-6">
            <StatPill label="Doses Today" value="8" color="bg-green-50 text-green-600" />
            <StatPill label="Pending" value="2" color="bg-orange-50 text-orange-600" />
          </div>

          <div className="space-y-3">
            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-purple-100 flex items-center justify-center text-purple-600">
                  <FileText className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Paracetamol Syrup</p>
                  <p className="text-xs text-gray-500">8:00 AM & 8:00 PM</p>
                </div>
              </div>
              <span className="text-xs bg-green-100 text-green-700 px-2 py-1 rounded">Taken</span>
            </div>

            <div className="flex items-center justify-between p-4 bg-gray-50 rounded-xl border border-gray-100">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-blue-100 flex items-center justify-center text-blue-600">
                  <Clock className="w-5 h-5" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-gray-900">Amlodipine 5mg</p>
                  <p className="text-xs text-gray-500">9:00 AM</p>
                </div>
              </div>
              <span className="text-xs bg-orange-100 text-orange-600 px-2 py-1 rounded">Pending</span>
            </div>
          </div>
        </div>

        {/* Decorative elements */}
        <div className="absolute -top-4 -right-4 w-20 h-20 bg-dawa-100 rounded-full blur-3xl opacity-50"></div>
        <div className="absolute -bottom-6 -left-6 w-24 h-24 bg-green-100 rounded-full blur-3xl opacity-50"></div>
      </div>

      {/* Floating badge */}
      <div className="absolute -top-6 -left-1/2 w-64 bg-white rounded-2xl shadow-lg border border-gray-100 p-4 flex items-center gap-3">
        <div className="w-10 h-10 bg-dawa-600 rounded-xl flex items-center justify-center text-white">
          <Bell className="w-5 h-5" />
        </div>
        <div>
          <p className="text-xs font-semibold text-gray-900">Missed Dose Alert</p>
          <p className="text-xs text-gray-500">Grandfather's 8:00 AM dose missed</p>
        </div>
      </div>
    </div>
  );
}

function StatPill({ label, value, color }) {
  return (
    <div className={`p-3 rounded-xl ${color} flex items-center justify-between`}>
      <span className="text-xs text-gray-600 font-medium">{label}</span>
      <span className="text-sm font-bold text-gray-900">{value}</span>
    </div>
  );
}
