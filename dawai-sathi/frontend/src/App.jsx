import { Routes, Route, Navigate } from 'react-router-dom';
import { useAuth } from './contexts/AuthContext';

// Pages
import Landing from './pages/Landing';
import Login from './pages/Login';
import Register from './pages/Register';
import ForgotPassword from './pages/ForgotPassword';
import FamilyDashboard from './pages/FamilyDashboard';
import DoctorDashboard from './pages/DoctorDashboard';
import NurseDashboard from './pages/NurseDashboard';
import Layout from './components/Layout';
import AddMember from './pages/AddMember';
import UploadScan from './pages/UploadScan';
import ConfirmMedicine from './pages/ConfirmMedicine';
import Schedule from './pages/Schedule';
import ElderMode from './pages/ElderMode';
import Alerts from './pages/Alerts';
import Settings from './pages/Settings';
import Medicines from './pages/Medicines';

function ProtectedRoute({ children }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }
  if (!user) return <Navigate to="/" replace />;
  return children;
}

function App() {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen items-center justify-center bg-gray-50">
        <div className="flex flex-col items-center gap-4">
          <div className="w-8 h-8 border-4 border-dawa-600 border-t-transparent rounded-full animate-spin"></div>
          <p className="text-sm text-gray-600">Loading...</p>
        </div>
      </div>
    );
  }

  // Not logged in -> Landing page
  if (!user) {
    return (
      <div className="min-h-screen bg-gray-50">
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Routes>
      </div>
  );
  }

  // Logged in -> role-based dashboard
  const getDashboard = () => {
    switch (user.userType) {
      case 'doctor':
        return <DoctorDashboard />;
      case 'nurse':
      case 'hospital_administrator':
        return <NurseDashboard />;
      case 'household':
      default:
        return <FamilyDashboard />;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/forgot-password" element={<ForgotPassword />} />

        {/* Protected app routes */}
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <Layout />
            </ProtectedRoute>
          }
        >
          <Route index element={getDashboard()} />
          <Route path="dashboard/family" element={<FamilyDashboard />} />
          <Route path="dashboard" element={getDashboard()} />
          <Route path="dashboard/doctor" element={<DoctorDashboard />} />
          <Route path="dashboard/nurse" element={<NurseDashboard />} />
          <Route path="family/add" element={<AddMember />} />
          <Route path="upload" element={<UploadScan />} />
          <Route path="confirm/:medicineId" element={<ConfirmMedicine />} />
          <Route path="schedule" element={<Schedule />} />
          <Route path="elder" element={<ElderMode />} />
          <Route path="alerts" element={<Alerts />} />
          <Route path="settings" element={<Settings />} />
          <Route path="medicines" element={<Medicines />} />
          <Route path="profile" element={<Settings />} />
          <Route path="family" element={<Navigate to="/family/add" replace />} />
        </Route>
      </Routes>
    </div>
  );
}

export default App;
