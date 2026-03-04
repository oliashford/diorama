import { ReactFlowProvider } from '@xyflow/react';
import { Canvas } from './canvas';
import './styles.css';

function App() {
  return (
    <div className="app">
      <ReactFlowProvider>
        <Canvas />
      </ReactFlowProvider>
    </div>
  );
}

export default App;
