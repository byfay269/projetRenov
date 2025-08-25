import React from 'react';
import { Link } from 'react-router-dom';
import Button from '../components/ui/Button';
import { Home, Search } from 'lucide-react';

const NotFound: React.FC = () => {
  return (
    <div className="min-h-[80vh] flex flex-col items-center justify-center">
      <div className="text-center max-w-md mx-auto">
        <div className="bg-gray-100 dark:bg-gray-800 p-4 rounded-full inline-flex items-center justify-center mb-6">
          <Search className="h-12 w-12 text-gray-500 dark:text-gray-400" />
        </div>
        
        <h1 className="text-3xl font-bold mb-2">404</h1>
        <h2 className="text-2xl font-semibold mb-4">Page Not Found</h2>
        
        <p className="text-gray-600 dark:text-gray-400 mb-6">
          The page you are looking for doesn't exist or has been moved.
        </p>
        
        <div className="flex justify-center">
          <Button
            as={Link}
            to="/"
            variant="primary"
            icon={<Home size={18} />}
          >
            Back to Home
          </Button>
        </div>
      </div>
    </div>
  );
};

export default NotFound;