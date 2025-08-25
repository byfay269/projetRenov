import React from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import Button from '../components/ui/Button';
import { Shield, Home } from 'lucide-react';

const Unauthorized: React.FC = () => {
  const { user } = useAuth();

  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center">
      <div className="text-center max-w-md mx-auto">
        <div className="bg-red-100 dark:bg-red-900/20 p-4 rounded-full inline-flex items-center justify-center mb-6">
          <Shield className="h-12 w-12 text-red-500 dark:text-red-400" />
        </div>
        
        <h1 className="text-3xl font-bold mb-4">Access Denied</h1>
        
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          {user 
            ? "You don't have permission to access this page. Please contact your administrator if you believe this is an error."
            : "You need to be logged in to access this page."}
        </p>
        
        <div className="flex justify-center space-x-4">
          <Button
            as={Link}
            to="/"
            variant="primary"
            icon={<Home size={18} />}
          >
            Back to Dashboard
          </Button>
        </div>
      </div>
    </div>
  );
};

export default Unauthorized;