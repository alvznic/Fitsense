import React, { useState, useRef, useEffect } from 'react';
import axios from 'axios';
import { UploadCloud, CheckCircle, Activity, FileVideo, X, LayoutGrid, Upload, PlayCircle, Trash2 } from 'lucide-react';
import clsx from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: (string | undefined | null | false)[]) {
  return twMerge(clsx(inputs));
}

interface Exercise {
  id: string;
  name: string;
}

interface CloudVideo {
  id: string;
  url: string;
  exercise_id: string;
  label: string;
  created_at: string;
}

function App() {
  const [activeTab, setActiveTab] = useState<'upload' | 'gallery'>('upload');
  
  // Dynamic Exercises State
  const [exercises, setExercises] = useState<Exercise[]>([]);
  
  // Upload State
  const [selectedExercise, setSelectedExercise] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<'idle' | 'uploading' | 'success' | 'error'>('idle');
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Gallery State
  const [videos, setVideos] = useState<CloudVideo[]>([]);
  const [isLoadingGallery, setIsLoadingGallery] = useState(false);
  const [filterExercise, setFilterExercise] = useState<string>('all');

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:8000';

  // Fetch dynamic exercises from the backend
  useEffect(() => {
    const fetchExercises = async () => {
      try {
        const res = await axios.get(`${apiUrl}/dataset/exercises`);
        if (res.data.status === 'success' && res.data.exercises.length > 0) {
          setExercises(res.data.exercises);
          setSelectedExercise(res.data.exercises[0].id);
        }
      } catch (err) {
        console.error("Failed to fetch exercises:", err);
      }
    };
    fetchExercises();
  }, [apiUrl]);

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
    formData.append('label', 'good_form'); // Automatically hardcoded to good_form
    formData.append('video', selectedFile, selectedFile.name);
    
    try {
      await axios.post(`${apiUrl}/dataset/upload`, formData, {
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

  const fetchGallery = async () => {
    setIsLoadingGallery(true);
    try {
      const res = await axios.get(`${apiUrl}/dataset/list`);
      if (res.data.status === 'success') {
        setVideos(res.data.videos);
      }
    } catch (err) {
      console.error("Failed to fetch gallery:", err);
    }
    setIsLoadingGallery(false);
  };
  
  const deleteVideo = async (public_id: string) => {
    if (!window.confirm("Are you sure you want to permanently delete this video from both Cloudinary and your local folder?")) {
      return;
    }
    try {
      await axios.delete(`${apiUrl}/dataset/delete?public_id=${encodeURIComponent(public_id)}`);
      fetchGallery();
    } catch (err) {
      console.error("Failed to delete video:", err);
      alert("Failed to delete video.");
    }
  };

  // Fetch gallery when tab changes
  useEffect(() => {
    if (activeTab === 'gallery') {
      fetchGallery();
    }
  }, [activeTab]);

  const filteredVideos = filterExercise === 'all' 
    ? videos 
    : videos.filter(v => v.exercise_id === filterExercise);

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-white selection:bg-cyan-500/30 font-sans">
      
      {/* Header & Tabs */}
      <div className="border-b border-zinc-800 bg-zinc-900/50 sticky top-0 z-50 backdrop-blur-xl">
        <div className="max-w-6xl mx-auto px-6 h-20 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="w-10 h-10 rounded-xl bg-cyan-500/10 flex items-center justify-center border border-cyan-500/20 shadow-[0_0_15px_rgba(6,182,212,0.15)]">
              <Activity className="w-5 h-5 text-cyan-400" />
            </div>
            <h1 className="text-xl font-black tracking-tight text-white">
              FitSense Dataset Studio
            </h1>
          </div>
          
          <div className="flex bg-zinc-800/50 p-1 rounded-full border border-zinc-700/50">
            <button 
              onClick={() => setActiveTab('upload')}
              className={cn(
                "px-6 py-2 rounded-full font-bold text-sm transition-all flex items-center gap-2",
                activeTab === 'upload' ? "bg-zinc-700 text-white shadow-md" : "text-zinc-400 hover:text-white"
              )}
            >
              <Upload className="w-4 h-4" /> Upload
            </button>
            <button 
              onClick={() => setActiveTab('gallery')}
              className={cn(
                "px-6 py-2 rounded-full font-bold text-sm transition-all flex items-center gap-2",
                activeTab === 'gallery' ? "bg-zinc-700 text-white shadow-md" : "text-zinc-400 hover:text-white"
              )}
            >
              <LayoutGrid className="w-4 h-4" /> Gallery
            </button>
          </div>
        </div>
      </div>

      <div className="max-w-6xl mx-auto px-6 py-12">
        
        {/* --- UPLOAD TAB --- */}
        {activeTab === 'upload' && (
          <div className="flex flex-col md:flex-row gap-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
            {/* Left Side: Uploader */}
            <div className="flex-1 flex flex-col gap-4">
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
                      Click here to select a training video. It will be automatically labeled as "Good Form".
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
                          'UPLOAD TO CLOUDINARY'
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
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-3xl p-6 backdrop-blur-xl max-h-[500px] flex flex-col">
                <h2 className="text-xs font-black tracking-widest text-zinc-500 mb-4 uppercase shrink-0">Target Exercise</h2>
                <div className="flex flex-col gap-2 overflow-y-auto pr-2 scrollbar-thin scrollbar-thumb-zinc-700">
                  {exercises.map((ex) => (
                    <button
                      key={ex.id}
                      onClick={() => setSelectedExercise(ex.id)}
                      className={cn(
                        "px-4 py-3 rounded-xl text-sm font-bold text-left transition-all shrink-0",
                        selectedExercise === ex.id 
                          ? "bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 shadow-[0_0_15px_rgba(6,182,212,0.1)]" 
                          : "bg-zinc-800/50 text-zinc-400 hover:bg-zinc-800 border border-transparent hover:border-zinc-700"
                      )}
                    >
                      {ex.name}
                    </button>
                  ))}
                  {exercises.length === 0 && (
                    <p className="text-zinc-500 text-sm text-center py-4">Loading exercises...</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* --- GALLERY TAB --- */}
        {activeTab === 'gallery' && (
          <div className="animate-in fade-in slide-in-from-bottom-4 duration-500">
            
            {/* Filters */}
            <div className="flex items-center gap-3 mb-8 overflow-x-auto pb-2 scrollbar-hide">
              <button
                onClick={() => setFilterExercise('all')}
                className={cn(
                  "px-5 py-2 rounded-full font-bold text-sm whitespace-nowrap transition-all border",
                  filterExercise === 'all' 
                    ? "bg-white text-black border-white" 
                    : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                )}
              >
                All Exercises
              </button>
              {exercises.map(ex => (
                <button
                  key={ex.id}
                  onClick={() => setFilterExercise(ex.id)}
                  className={cn(
                    "px-5 py-2 rounded-full font-bold text-sm whitespace-nowrap transition-all border",
                    filterExercise === ex.id 
                      ? "bg-cyan-500/20 text-cyan-400 border-cyan-500/30" 
                      : "bg-zinc-900 text-zinc-400 border-zinc-800 hover:bg-zinc-800"
                  )}
                >
                  {ex.name}
                </button>
              ))}
            </div>

            {isLoadingGallery ? (
              <div className="flex flex-col items-center justify-center py-20">
                <div className="w-12 h-12 border-4 border-zinc-800 border-t-cyan-500 rounded-full animate-spin mb-4" />
                <p className="text-zinc-500 font-bold tracking-wide">FETCHING FROM CLOUDINARY...</p>
              </div>
            ) : filteredVideos.length === 0 ? (
              <div className="text-center py-32 bg-zinc-900/30 rounded-3xl border border-zinc-800 border-dashed">
                <FileVideo className="w-16 h-16 text-zinc-700 mx-auto mb-4" />
                <h3 className="text-2xl font-bold text-zinc-500">No videos found.</h3>
                <p className="text-zinc-600 mt-2">Upload some datasets to see them here.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredVideos.map((video) => {
                  const exerciseName = exercises.find(e => e.id === video.exercise_id)?.name || video.exercise_id;

                  return (
                    <div key={video.id} className="group bg-zinc-900 rounded-3xl overflow-hidden border border-zinc-800 hover:border-zinc-700 transition-all shadow-xl hover:shadow-2xl hover:-translate-y-1 flex flex-col">
                      
                      {/* Video Player */}
                      <div className="relative aspect-video bg-black overflow-hidden flex items-center justify-center shrink-0">
                        <video 
                          src={video.url} 
                          className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-700"
                          loop 
                          muted 
                          playsInline
                          onMouseEnter={(e) => e.currentTarget.play()}
                          onMouseLeave={(e) => { e.currentTarget.pause(); e.currentTarget.currentTime = 0; }}
                        />
                        <div className="absolute inset-0 bg-black/20 group-hover:bg-transparent transition-colors flex items-center justify-center pointer-events-none">
                          <PlayCircle className="w-12 h-12 text-white/50 group-hover:opacity-0 transition-opacity" />
                        </div>
                        
                        {/* Delete Button overlay */}
                        <button 
                          onClick={() => deleteVideo(video.id)}
                          className="absolute top-4 right-4 bg-red-500/90 text-white p-2 rounded-full opacity-0 group-hover:opacity-100 transition-opacity hover:bg-red-500 hover:scale-110 shadow-lg pointer-events-auto z-10"
                          title="Delete Video"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Metadata */}
                      <div className="p-5 flex-1 flex flex-col justify-between">
                        <h3 className="font-black text-lg text-white mb-2">{exerciseName}</h3>
                        <p className="text-xs font-medium text-zinc-500 font-mono truncate">
                          Uploaded: {new Date(video.created_at).toLocaleString()}
                        </p>
                      </div>
                      
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

export default App;
