import React from 'react';
import { MobileContainer } from './components/MobileContainer';
import { Settings } from './features/settings/Settings';

export const App: React.FC = () => {
  return (
    <MobileContainer>
      <Settings />
    </MobileContainer>
  );
};

export default App;
