import { Navigate } from 'react-router-dom'
import BRAND from '../config/brand'
import { useAuth } from '../auth/AuthContext'
import { useBranchContext } from '../context/BranchContext'
import AdminDashboard from './dashboards/AdminDashboard'
import ManagerDashboard from './dashboards/ManagerDashboard'
import CaptainDashboard from './dashboards/CaptainDashboard'
import WaiterDashboard from './dashboards/WaiterDashboard'
import ReceptionistDashboard from './dashboards/ReceptionistDashboard'
import CashierDashboard from './dashboards/CashierDashboard'
import CustomerDashboard from './dashboards/CustomerDashboard'

// Each role gets its own dashboard. When an account holds several roles, the most senior one is shown.
const BY_ROLE = [
  ['ADMIN', AdminDashboard],
  ['MANAGER', ManagerDashboard],
  ['CAPTAIN', CaptainDashboard],
  ['RECEPTIONIST', ReceptionistDashboard],
  ['CASHIER', CashierDashboard],
  ['WAITER', WaiterDashboard],
]

export default function Dashboard() {
  const { status, roles } = useAuth()
  const { branchId } = useBranchContext()
  if (status === 'loading') {
    return <p className={`px-6 py-20 text-center ${BRAND.theme.textMuted}`}>Loading your dashboard…</p>
  }
  if (status !== 'authenticated') return <Navigate to="/login" replace />
  const match = BY_ROLE.find(([role]) => roles.includes(role))
  if (roles.length === 0) {
    return <p className={`px-6 py-20 text-center ${BRAND.theme.textMuted}`}>Your account has no active role or outlet assignment.</p>
  }
  const View = match ? match[1] : CustomerDashboard
  return <View key={View === AdminDashboard ? 'admin' : branchId || 'default'} />
}
