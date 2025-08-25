import React, { useEffect } from 'react';

const MyComponent = () => {
  useEffect(() => {
    // Assurez-vous que jQuery est chargé
    if (window.$) {
      // Utilisez jQuery ici
      $(document).ready(function() {
        $('#action_menu_btn').click(function() {
          $('.action_menu').toggle();
        });
      });
    }
  }, []);

  return (
    <div>
      {/* Votre JSX ici */}
      <button id="action_menu_btn">Toggle Menu</button>
      <div className="action_menu" style={{ display: 'none' }}>
        {/* Contenu du menu */}
        Menu Content
      </div>
    </div>
  );
};

export default MyComponent;
