import React from 'react';
import { Menu, UserCircle, LogOut } from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { Link } from 'react-router-dom';

const AdminHeader = ({ setSidebarOpen }) => {
  const { user, logout } = useAuth();

  return (
    <header className="bg-white border-b border-gray-200 h-16 flex items-center justify-between px-4 sm:px-6 lg:px-8">
      {/* Mobile Menu Button */}
      <div className="flex items-center">
        <button
          className="text-gray-500 hover:text-gray-700 lg:hidden"
          onClick={() => setSidebarOpen(true)}
        >
          <Menu className="w-6 h-6" />
        </button>
        <h1 className="ml-4 text-xl font-semibold text-gray-800 lg:hidden">Dashboard</h1>
      </div>

      {/* Right side profile / actions */}
      <div className="flex items-center space-x-4 ml-auto">
        <div className="flex items-center space-x-2">
          {user?.avatar ? (
            <img src={user.avatar} alt={user.name} className="w-8 h-8 rounded-full object-cover border border-gray-200" />
          ) : (
            <UserCircle className="w-8 h-8 text-gray-400" />
          )}
          <span className="text-sm font-medium text-gray-700 hidden sm:block">{user?.name}</span>
        </div>
        
        <button 
          onClick={logout}
          className="text-gray-500 hover:text-red-600 transition-colors p-2"
          title="Logout"
        >
          <LogOut className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};

export default AdminHeader;
