import React, { useState, useRef } from 'react';
import axios from 'axios';
import { UploadCloud, CheckCircle, Activity, FileVideo, X } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

// Helper for tailwind class merging
export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

const EXERCISES = [
  { id: 'bicep_curl', name: 'Bicep Curl' },
  { id: 'squat', name: 'Barbell Squat' },
  { id: 'pushup', name: 'Push Up' },
  { id: 'shoulder_press', name: 'Shoulder Press' },
  { id: 'lateral_raise', name: 'Lateral Raise' },
];

const LABELS = [
  { id: 'good_form', name: 'Good Form (Perfect)', color: 'bg-green-500/10 text-green-500 border-green-500/20' },
  { id: 'knees_caving', name: 'Knees Caving In', color: 'bg-red-500/10 text-red-500 border-red-500/20' },
  { id: 'not_low_enough', name: 'Not Low Enough', color: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20' },
  { id: 'back_rounded', name: 'Back Rounded', color: 'bg-orange-500/10 text-orange-500 border-orange-500/20' },
  { id: 'swinging', name: 'Swinging / Momentum', color: 'bg-purple-500/10 text-purple-500 border-purple-500/20' },
];

function App() {
  const [selectedExercise, setSelectedExercise] = useState(EXERCISES[0].id);
  const [selectedLabel, setSelectedLabel] = useState(LABELS[0].id);
  
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      setSelectedFile(e.target.files[0]);
      setUploadStatus('idle');
    }
  };

  const uploadVideo = async () => {
    if (!selectedFile) return;
    
    setUploadStatus('uploading');
    
    const formData = new FormData();
    formData.append('exercise_id', selectedExercise);
    formData.append('label', selectedLabel);
    formData.append('video', selectedFile, selectedFile.name);
    
    try {
      await axios.post('http://localhost:8000/dataset/upload', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setUploadStatus('success');
      setTimeout(() => {
        setSelectedFile(null);
        setUploadStatus('idle');
      }, 2000);
    } catch (err) {
      console.error(err);
      setUploadStatus('error');
    }
  };

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white selection:bg-cyan-500/30 font-sans">
      <div className="max-w-6xl mx-auto px-6 py-12 flex flex-col md:flex-row gap-8">
        
        {/* Left Side: Uploader */}
        <div className="flex-1 flex flex-col gap-4">
          <div className="flex items-center justify-between mb-2">
            <div>
              <h1 className="text-3xl font-black tracking-tight text-white flex items-center gap-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
                  <Activity className="w-5 h-5 text-cyan-400" />
                </div>
                FitSense Dataset Uploader
              </h1>
              <p className="text-zinc-400 mt-2 text-sm font-medium">Upload your pre-recorded video datasets to the AI Engine.</p>
            </div>
          </div>
          
          <div 
            onClick={() => !selectedFile && fileInputRef.current?.click()}
            className={cn(
              "relative rounded-3xl overflow-hidden bg-zinc-900 border-2 border-dashed shadow-2xl shadow-black aspect-[4/3] flex flex-col items-center justify-center transition-all",
              !selectedFile ? "border-zinc-700 hover:border-cyan-500/50 cursor-pointer hover:bg-zinc-800/80" : "border-zinc-800"
            )}
          >
            <input 
              type="file" 
              accept="video/*" 
              className="hidden" 
              ref={fileInputRef}
              onChange={handleFileChange}
            />
            
            {!selectedFile ? (
              <div className="text-center p-8 pointer-events-none">
                <div className="w-20 h-20 rounded-full bg-zinc-800 flex items-center justify-center mx-auto mb-6 shadow-inner">
                  <UploadCloud className="w-10 h-10 text-zinc-400" />
                </div>
                <h3 className="text-xl font-black text-white mb-2">Select a Video File</h3>
                <p className="text-zinc-400 font-medium text-sm max-w-sm mx-auto">
                  Click here to browse your computer and select a video to upload.
                </p>
              </div>
            ) : (
              <div className="w-full h-full p-8 flex flex-col items-center justify-center bg-zinc-900">
                <div className="w-24 h-24 rounded-2xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center mb-6 shadow-[0_0_30px_rgba(6,182,212,0.15)]">
                  <FileVideo className="w-12 h-12 text-cyan-400" />
                </div>
                <h3 className="text-2xl font-black text-white mb-2 text-center break-all">{selectedFile.name}</h3>
                <p className="text-zinc-400 font-bold mb-8">
                  {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB
                </p>
                
                <div className="flex gap-4">
                  <button 
                    onClick={() => {
                      setSelectedFile(null);
                      setUploadStatus('idle');
                    }}
                    className="px-6 py-3 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-sm transition-all"
                    disabled={uploadStatus === 'uploading'}
                  >
                    Cancel
                  </button>
                  <button 
                    onClick={uploadVideo}
                    disabled={uploadStatus === 'uploading'}
                    className="px-8 py-3 rounded-full bg-cyan-500 hover:bg-cyan-400 text-cyan-950 font-black text-sm transition-all shadow-[0_0_20px_rgba(6,182,212,0.4)] disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                  >
                    {uploadStatus === 'uploading' ? (
                      <>
                        <UploadCloud className="w-4 h-4 animate-bounce" />
                        UPLOADING...
                      </>
                    ) : (
                      'UPLOAD TO AI ENGINE'
                    )}
                  </button>
                </div>
                
                {uploadStatus === 'success' && (
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-green-500 text-green-950 px-6 py-2 rounded-full font-black text-sm tracking-wide shadow-[0_0_20px_rgba(34,197,94,0.4)] flex items-center gap-2 animate-in fade-in slide-in-from-top-4">
                    <CheckCircle className="w-4 h-4" />
                    UPLOADED SUCCESSFULLY!
                  </div>
                )}
                {uploadStatus === 'error' && (
                  <div className="absolute top-6 left-1/2 -translate-x-1/2 bg-red-500 text-white px-6 py-2 rounded-full font-black text-sm tracking-wide shadow-[0_0_20px_rgba(239,68,68,0.4)] flex items-center gap-2">
                    <X className="w-4 h-4" />
                    UPLOAD FAILED!
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
        
        {/* Right Side: Controls */}
        <div className="w-full md:w-[400px] flex flex-col gap-6 pt-4">
          
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6 backdrop-blur-xl">
            <h2 className="text-xs font-black tracking-widest text-zinc-500 mb-4 uppercase">1. Target Exercise</h2>
            <div className="flex flex-col gap-2">
              {EXERCISES.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => setSelectedExercise(ex.id)}
                  className={cn(
                    "px-4 py-3 rounded-xl text-sm font-bold text-left transition-all",
                    selectedExercise === ex.id 
                      ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.1)]" 
                      : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 border border-transparent hover:border-zinc-700"
                  )}
                >
                  {ex.name}
                </button>
              ))}
            </div>
          </div>
          
          <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6 backdrop-blur-xl">
            <h2 className="text-xs font-black tracking-widest text-zinc-500 mb-4 uppercase">2. Form Label</h2>
            <div className="flex flex-col gap-2">
              {LABELS.map((lbl) => (
                <button
                  key={lbl.id}
                  onClick={() => setSelectedLabel(lbl.id)}
                  className={cn(
                    "px-4 py-3 rounded-xl text-sm font-bold text-left transition-all border",
                    selectedLabel === lbl.id 
                      ? lbl.color 
                      : "bg-zinc-800/50 text-zinc-400 border-transparent hover:bg-zinc-800 hover:border-zinc-700"
                  )}
                >
                  {lbl.name}
                </button>
              ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
}

export default App;
