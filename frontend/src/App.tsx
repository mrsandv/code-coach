import React, { useState, useEffect } from 'react';
import Editor from '@monaco-editor/react';
import { Settings, Play, Send, Shield, Zap, Trophy, Activity } from 'lucide-react';
import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

function App() {
  const [code, setCode] = useState<string>('');
  const [difficulty, setDifficulty] = useState<'Easy' | 'Normal' | 'Hard' | 'Survival'>('Normal');
  const [status, setStatus] = useState<'idle' | 'running' | 'success' | 'error'>('idle');
  const [backendHealth, setBackendHealth] = useState<boolean>(false);
  const [problems, setProblems] = useState<any[]>([]);
  const [currentProblem, setCurrentProblem] = useState<any>(null);
  const [showSettings, setShowSettings] = useState(false);
  const [config, setConfig] = useState({
    apiKey: localStorage.getItem('trainer_api_key') || '',
    localUrl: localStorage.getItem('trainer_local_url') || 'http://localhost:11434',
  });
  const [coachFeedback, setCoachFeedback] = useState<string>("¡Listo para empezar! Elige un reto.");
  const [output, setOutput] = useState<string>("");

  useEffect(() => {
    const init = async () => {
      try {
        const health = await axios.get(`${API_URL}/health`);
        setBackendHealth(health.data === 'OK');
        
        const problemsResp = await axios.get(`${API_URL}/problems`);
        setProblems(problemsResp.data);
        if (problemsResp.data.length > 0) {
          setCurrentProblem(problemsResp.data[0]);
          setCode(problemsResp.data[0].initial_code);
        }
      } catch (e) {
        console.error("Init failed", e);
      }
    };
    init();
  }, []);

  // Periodic coach feedback
  useEffect(() => {
    if (!currentProblem || code.length < 10) return;
    
    const timer = setTimeout(async () => {
      try {
        const resp = await axios.post(`${API_URL}/coach`, {
          code,
          problem_description: currentProblem.description,
          difficulty,
          local_ai_url: config.localUrl || null,
        });
        setCoachFeedback(resp.data.feedback);
      } catch (e) {
        console.error("Coach failed", e);
      }
    }, 15000); // Every 15s of no typing

    return () => clearTimeout(timer);
  }, [code, currentProblem, difficulty]);

  const handleRun = async () => {
    setStatus('running');
    setOutput("Ejecutando...");
    try {
      const resp = await axios.post(`${API_URL}/execute`, {
        code,
        language: currentProblem?.language || 'javascript'
      });
      setOutput(resp.data.stdout || resp.data.stderr || resp.data.error || "Sin salida.");
      setStatus(resp.data.exit_code === 0 ? 'success' : 'error');
    } catch (e) {
      setOutput("Error de conexión con el servidor.");
      setStatus('error');
    }
  };

  const saveSettings = () => {
    localStorage.setItem('trainer_api_key', config.apiKey);
    localStorage.setItem('trainer_local_url', config.localUrl);
    setShowSettings(false);
  };

  return (
    <div className="flex flex-col h-screen w-full bg-slate-900 text-slate-100 font-sans">
      {/* Header */}
      <header className="flex items-center justify-between px-6 py-4 bg-slate-800 border-b border-slate-700 shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-2 bg-indigo-600 rounded-lg">
            <Zap className="w-6 h-6 text-white" />
          </div>
          <h1 className="text-xl font-bold tracking-tight">Coding<span className="text-indigo-400">Trainer</span></h1>
        </div>

        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 px-3 py-1 bg-slate-700 rounded-full text-sm font-medium">
            <Activity className={`w-4 h-4 ${backendHealth ? 'text-green-400' : 'text-red-400'}`} />
            <span>Backend: {backendHealth ? 'Online' : 'Offline'}</span>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-sm text-slate-400">Modo:</span>
            <select 
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value as any)}
              className="bg-slate-700 border-none rounded-md px-2 py-1 text-sm focus:ring-2 focus:ring-indigo-500"
            >
              <option value="Easy">Easy (Fácil)</option>
              <option value="Normal">Normal</option>
              <option value="Hard">Hard (Difícil)</option>
              <option value="Survival">Survival</option>
            </select>
          </div>

          <button 
            onClick={() => setShowSettings(true)}
            className="p-2 hover:bg-slate-700 rounded-full transition-colors"
          >
            <Settings className="w-5 h-5 text-slate-400" />
          </button>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex flex-1 overflow-hidden relative">
        {/* Settings Modal */}
        {showSettings && (
          <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
            <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 shadow-2xl w-full max-w-md">
              <h2 className="text-xl font-bold mb-6">Configuración de IA</h2>
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">OpenAI API Key (Opcional)</label>
                  <input 
                    type="password"
                    value={config.apiKey}
                    onChange={(e) => setConfig({...config, apiKey: e.target.value})}
                    placeholder="sk-..."
                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-500 uppercase mb-1">Local AI URL (Ollama)</label>
                  <input 
                    type="text"
                    value={config.localUrl}
                    onChange={(e) => setConfig({...config, localUrl: e.target.value})}
                    placeholder="http://localhost:11434"
                    className="w-full bg-slate-900 border border-slate-700 rounded-md px-3 py-2 text-sm focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-8">
                <button onClick={() => setShowSettings(false)} className="px-4 py-2 text-sm text-slate-400 hover:text-white">Cancelar</button>
                <button onClick={saveSettings} className="px-6 py-2 bg-indigo-600 rounded-lg text-sm font-bold">Guardar</button>
              </div>
            </div>
          </div>
        )}

        {/* Left Panel: Info & Results */}
        <div className="w-1/3 flex flex-col border-r border-slate-700 bg-slate-800/50">
          <div className="p-6 overflow-y-auto flex-1">
            <div className="flex items-center gap-2 mb-4">
              <Trophy className="w-5 h-5 text-yellow-500" />
              <h2 className="text-lg font-semibold text-slate-200">
                {currentProblem ? currentProblem.title : 'Cargando reto...'}
              </h2>
            </div>
            <p className="text-slate-400 mb-6 leading-relaxed">
              {currentProblem ? currentProblem.description : 'Buscando el siguiente desafío en los servidores...'}
            </p>

            <div className="space-y-4">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-500">Resultados</h3>
              <div className={`p-4 rounded-lg border min-h-[100px] font-mono text-sm whitespace-pre-wrap ${
                status === 'success' ? 'bg-green-900/20 border-green-500/30 text-green-300' :
                status === 'error' ? 'bg-red-900/20 border-red-500/30 text-red-300' :
                'bg-slate-900/50 border-slate-700 text-slate-500'
              }`}>
                {output || 'Corre el código para ver los resultados...'}
              </div>
            </div>
          </div>

          {/* Coach Feedback Area */}
          <div className="p-6 bg-indigo-900/20 border-t border-indigo-500/30">
            <div className="flex items-center gap-2 mb-2">
              <Shield className="w-4 h-4 text-indigo-400" />
              <span className="text-xs font-bold uppercase tracking-widest text-indigo-400">AI Coach</span>
            </div>
            <p className="text-sm text-indigo-200 italic">
              "{coachFeedback}"
            </p>
          </div>
        </div>

        {/* Editor Area */}
        <div className="flex-1 flex flex-col relative">
          <Editor
            height="100%"
            defaultLanguage="javascript"
            theme="vs-dark"
            value={code}
            onChange={(value) => setCode(value || '')}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              padding: { top: 20 },
              smoothScrolling: true,
              cursorBlinking: 'smooth',
            }}
          />

          {/* Floating Actions */}
          <div className="absolute bottom-6 right-6 flex gap-3">
            <button 
              onClick={handleRun}
              disabled={status === 'running'}
              className="flex items-center gap-2 px-6 py-2 bg-slate-700 hover:bg-slate-600 text-white rounded-lg font-bold transition-all disabled:opacity-50"
            >
              <Play className="w-4 h-4" />
              Ejecutar
            </button>
            <button 
              className="flex items-center gap-2 px-6 py-2 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg font-bold shadow-lg shadow-indigo-500/20 transition-all"
            >
              <Send className="w-4 h-4" />
              Enviar
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}

export default App;
