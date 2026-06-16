import { NavLink, useNavigate } from 'react-router-dom';
import { 
  MessageSquare, 
  Link as LinkIcon, 
  Users, 
  BarChart3, 
  Settings, 
  LogOut,
  ChevronDown,
  Shield
} from 'lucide-react';
import { useAuth } from '../contexts/AuthContext';
import './Sidebar.css';

export default function Sidebar() {
  const navigate = useNavigate();
  const { user, signOut } = useAuth();

  const handleLogout = async () => {
    await signOut();
    navigate('/login');
  };

  // Extract display name from email
  const displayName = user?.email?.split('@')[0] ?? 'Usuário';
  const displayRole = 'Perfil de Conexão';

  return (
    <aside className="sidebar">
      <div className="sidebar-header">
        <div className="sidebar-logo">FLOW</div>
      </div>
      
      <div className="sidebar-profile">
        <div className="profile-avatar">
          {displayName.charAt(0).toUpperCase()}
        </div>
        <div className="profile-info">
          <span className="profile-name">{displayName}</span>
          <span className="profile-role">{displayRole}</span>
        </div>
        <ChevronDown size={14} style={{marginLeft: 'auto', opacity: 0.5}} />
      </div>

      <div className="sidebar-divider" />

      <div className="sidebar-section-label">Menu Principal</div>

      <nav className="sidebar-nav">
        <NavLink 
          to="/chat" 
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <MessageSquare className="nav-icon" />
          <span>Conversas</span>
          <span className="nav-badge">33</span>
        </NavLink>
        
        <NavLink 
          to="/connections" 
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <LinkIcon className="nav-icon" />
          <span>Conexões</span>
        </NavLink>

        <NavLink 
          to="/security" 
          className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
        >
          <Shield className="nav-icon" />
          <span>Segurança</span>
        </NavLink>

        <div className="nav-item disabled">
          <Users className="nav-icon" />
          <span>Contatos</span>
        </div>
        
        <div className="nav-item disabled">
          <BarChart3 className="nav-icon" />
          <span>Relatórios</span>
        </div>

        <div className="sidebar-bottom">
          <div className="nav-item disabled">
            <Settings className="nav-icon" />
            <span>Configurações</span>
          </div>
          <div className="nav-item" onClick={handleLogout} style={{cursor: 'pointer'}}>
            <LogOut className="nav-icon" />
            <span>Sair</span>
          </div>
        </div>
      </nav>
    </aside>
  );
}
