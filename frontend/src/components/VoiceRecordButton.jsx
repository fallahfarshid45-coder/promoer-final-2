import React, { useState, useRef, useEffect, useCallback } from 'react';

const VoiceRecordButton = ({ onAnalysisComplete, onLocationFetched, apiBaseUrl = '' }) => {
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [error, setError] = useState(null);
  
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const timerRef = useRef(null);
  const streamRef = useRef(null);

  // Format time as MM:SS
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Get current location
  const fetchLocation = useCallback(() => {
    if (!navigator.geolocation) {
      console.warn('Geolocation not supported');
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude, longitude } = position.coords;
        
        try {
          // Reverse geocoding to get street address
          const response = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&lat=${latitude}&lon=${longitude}&accept-language=fa`
          );
          const data = await response.json();
          
          const address = data.display_name || '';
          const street = data.address?.road || data.address?.neighbourhood || '';
          
          if (onLocationFetched) {
            onLocationFetched({
              latitude,
              longitude,
              address,
              street
            });
          }
        } catch (err) {
          console.error('Error fetching address:', err);
          if (onLocationFetched) {
            onLocationFetched({ latitude, longitude, address: '', street: '' });
          }
        }
      },
      (err) => {
        console.error('Geolocation error:', err);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  }, [onLocationFetched]);

  // Start recording
  const startRecording = async () => {
    try {
      setError(null);
      audioChunksRef.current = [];
      
      // Fetch location when recording starts
      fetchLocation();
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 44100
        } 
      });
      
      streamRef.current = stream;
      
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported('audio/webm') ? 'audio/webm' : 'audio/mp4'
      });
      
      mediaRecorderRef.current = mediaRecorder;
      
      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };
      
      mediaRecorder.onstop = () => {
        processRecording();
      };
      
      mediaRecorder.start(1000); // Collect data every second
      setIsRecording(true);
      setRecordingTime(0);
      
      // Start timer
      timerRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
    } catch (err) {
      console.error('Error starting recording:', err);
      setError('دسترسی به میکروفون امکان‌پذیر نیست');
    }
  };

  // Stop recording
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
      
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    }
  };

  // Process and send recording to API
  const processRecording = async () => {
    setIsProcessing(true);
    
    try {
      const audioBlob = new Blob(audioChunksRef.current, { 
        type: mediaRecorderRef.current?.mimeType || 'audio/webm' 
      });
      
      // Convert to base64
      const reader = new FileReader();
      reader.readAsDataURL(audioBlob);
      
      reader.onloadend = async () => {
        const base64Audio = reader.result.split(',')[1];
        const mimeType = audioBlob.type;
        
        try {
          const response = await fetch(`${apiBaseUrl}/api/analyze-voice`, {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({
              audio_base64: base64Audio,
              mime_type: mimeType
            })
          });
          
          if (!response.ok) {
            throw new Error('خطا در تحلیل صدا');
          }
          
          const result = await response.json();
          
          if (onAnalysisComplete) {
            onAnalysisComplete(result);
          }
          
        } catch (err) {
          console.error('Error analyzing voice:', err);
          setError('خطا در تحلیل صدا. لطفاً دوباره تلاش کنید.');
        } finally {
          setIsProcessing(false);
        }
      };
      
    } catch (err) {
      console.error('Error processing recording:', err);
      setError('خطا در پردازش ضبط صدا');
      setIsProcessing(false);
    }
  };

  // Handle button click
  const handleClick = () => {
    if (isProcessing) return;
    
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  };

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  return (
    <>
      <button
        className={`voice-record-btn ${isRecording ? 'recording' : ''} ${isProcessing ? 'processing' : ''}`}
        onClick={handleClick}
        disabled={isProcessing}
        title={isRecording ? 'توقف ضبط' : 'شروع ضبط صدا'}
      >
        {/* Rotating rings - always visible */}
        <div className="voice-btn-ring"></div>
        <div className="voice-btn-ring-2"></div>
        <div className="voice-btn-ring-3"></div>
        
        {/* Floating dots */}
        <div className="voice-btn-dots">
          {[...Array(8)].map((_, i) => (
            <div key={i} className="voice-btn-dot"></div>
          ))}
        </div>
        
        {/* Content based on state */}
        {isProcessing ? (
          <>
            <div className="ai-processing-container">
              <div className="ai-orbit ai-orbit-1"></div>
              <div className="ai-orbit ai-orbit-2"></div>
              <div className="ai-orbit ai-orbit-3"></div>
              <div className="ai-core"></div>
            </div>
            <div className="ai-particles">
              {[...Array(6)].map((_, i) => (
                <div key={i} className="ai-particle"></div>
              ))}
            </div>
          </>
        ) : isRecording ? (
          <>
            <div className="sound-waves">
              {[...Array(5)].map((_, i) => (
                <div key={i} className="sound-wave-bar"></div>
              ))}
            </div>
            <span className="recording-timer">{formatTime(recordingTime)}</span>
          </>
        ) : (
          <svg className="mic-icon" viewBox="0 0 24 24" fill="currentColor" width="28" height="28">
            <path d="M12 14c1.66 0 3-1.34 3-3V5c0-1.66-1.34-3-3-3S9 3.34 9 5v6c0 1.66 1.34 3 3 3zm5.91-3c-.49 0-.9.36-.98.85C16.52 14.2 14.47 16 12 16s-4.52-1.8-4.93-4.15c-.08-.49-.49-.85-.98-.85-.61 0-1.09.54-1 1.14.49 3 2.89 5.35 5.91 5.78V20c0 .55.45 1 1 1s1-.45 1-1v-2.08c3.02-.43 5.42-2.78 5.91-5.78.1-.6-.39-1.14-1-1.14z"/>
          </svg>
        )}
        
        {/* AI Label */}
        <span className="ai-label">AI</span>
      </button>
      
      {/* Error toast */}
      {error && (
        <div className="voice-error-toast">
          {error}
          <button onClick={() => setError(null)}>✕</button>
        </div>
      )}
    </>
  );
};

export default VoiceRecordButton;
