import React, { useState, useEffect, useRef, useCallback } from "react";
import axios from "axios";
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";
import { ToastContainer, toast } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import './App.css';
import AdminPanel from "./AdminPanel"
import AdminLogin from "./AdminLogin";
import UserLogin from "./UserLogin";
import ReviewModal from "./components/ReviewModal";
import HistoryModal from "./components/HistoryModal";
import AILoader from "./components/AILoader";
import { Routes, Route, useNavigate, Navigate } from 'react-router-dom';

// آدرس بک‌اند API
const API_URL = "https://api.promoter.thevuteam.com";

function App(){
  const navigate = useNavigate();
  const [token, setToken] = useState(localStorage.getItem('token') || '');
  const [user, setUser] = useState(null);
  const [showProfile, setShowProfile] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [showTasks, setShowTasks] = useState(false);
  const [myTasks, setMyTasks] = useState([]);
  const [newTaskCount, setNewTaskCount] = useState(0);
  const prevTaskCountRef = useRef(0);
  const [isRegistering, setIsRegistering] = useState(false);
  
  // Stats State
  const [stats, setStats] = useState({
    today: 0,
    week: 0,
    total: 0
  });
  
  // Fetch Stats Function
  const fetchStats = useCallback(async () => {
    if (!token) return;
    try {
      const res = await axios.get(`${API_URL}/forms/stats`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setStats({
        today: res.data.today || 0,
        week: res.data.week || 0,
        total: res.data.total || 0
      });
    } catch (err) {
      console.log('Error fetching stats:', err?.message || err);
    }
  }, [token]);
  
  // Voice Recording
  const [isRecording, setIsRecording] = useState(false);
  const [audioBlob, setAudioBlob] = useState(null);
  const [recordingTime, setRecordingTime] = useState(0);
  const [showVoiceModal, setShowVoiceModal] = useState(false);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const recordingIntervalRef = useRef(null);
  const [login, setLogin] = useState({
    username:'',
    password:'',
    full_name:'',
    phone_number:'',
    team_name:''
  });
  const [form, setForm] = useState({
    date: new DateObject({ calendar: persian, locale: persian_fa }).format(),
    time: new DateObject({ calendar: persian, locale: persian_fa }).format("HH:mm"),
    store_name:'', 
    location:'', 
    transaction_amount: '',
    promoter_name: '',
    team_name: '',
    supervisor_name: '',
    row_number: '',
    address_floor: '',
    business_type: '',
    seller_number: '',
    online_shop_experience: '',
    seller_role: '',
    discount_amount: '',
    note: '',
    online_shop_status: ''
  });
  const [locationMeta, setLocationMeta] = useState({
    lat: null,
    lng: null,
    mapUrl: '',
    nearestStreet: ''
  });
  const [loading, setLoading] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);

  // Voice Recording Functions
  const startRecording = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaRecorderRef.current = new MediaRecorder(stream);
      audioChunksRef.current = [];
      
      mediaRecorderRef.current.ondataavailable = (e) => {
        if (e.data.size > 0) {
          audioChunksRef.current.push(e.data);
        }
      };
      
      mediaRecorderRef.current.onstop = () => {
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        setAudioBlob(audioBlob);
        stream.getTracks().forEach(track => track.stop());
      };
      
      mediaRecorderRef.current.start();
      setIsRecording(true);
      setRecordingTime(0);
      
      recordingIntervalRef.current = setInterval(() => {
        setRecordingTime(prev => prev + 1);
      }, 1000);
      
      toast.info("🎤 ضبط صدا شروع شد...");
    } catch (err) {
      toast.error("دسترسی به میکروفون رد شد");
      console.error('Microphone access denied:', err);
    }
  };
  
  const stopRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingIntervalRef.current);
      setShowVoiceModal(true);
      toast.success("ضبط صدا پایان یافت");
    }
  };
  
  const cancelRecording = () => {
    if (mediaRecorderRef.current && isRecording) {
      mediaRecorderRef.current.stop();
      setIsRecording(false);
      clearInterval(recordingIntervalRef.current);
      setAudioBlob(null);
    }
    setShowVoiceModal(false);
  };
  
  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // تابع فرمت‌دهی عدد با جداکننده هزارگان
  const formatNumber = (value) => {
    if (!value) return '';
    const numStr = value.toString().replace(/[^0-9]/g, '');
    return numStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  // تابع حذف فرمت و گرفتن عدد خام
  const unformatNumber = (value) => {
    if (!value) return '';
    return value.toString().replace(/,/g, '');
  };
  
  const sendVoiceToAI = async () => {
    if (!audioBlob) return;
    
    setLoading(true);
    try {
      // ارسال مستقیم فایل صوتی به API آنالیز
      const formData = new FormData();
      formData.append('file', audioBlob, 'voice-report.webm');
      
      toast.info("🤖 در حال آنالیز صدا توسط هوش مصنوعی...");
      
      const aiRes = await axios.post(`${API_URL}/ai/analyze-voice`, formData, {
        headers: { 
          'Content-Type': 'multipart/form-data',
          Authorization: `Bearer ${token}` 
        }
      });
      
      if (aiRes.data.success && aiRes.data.data) {
        const extractedData = aiRes.data.data;
        
        // Map AI response fields to form fields
        const fieldMapping = {
          store_name: extractedData.store_name || '',
          seller_number: extractedData.seller_number || '',
          discount_amount: extractedData.discount_amount?.replace('%', '') || '',
          online_shop_experience: extractedData.online_shop_experience || '',
          note: extractedData.note || '',
          business_type: extractedData.business_type || '',
          seller_role: extractedData.seller_role || '',
          online_shop_status: extractedData.selected_package || '',
          transaction_amount: extractedData.transaction_amount || '',
          address_floor: extractedData.address_floor || ''
        };
        
        // Update form with extracted fields (only non-empty values)
        setForm(prev => {
          const updated = { ...prev };
          Object.keys(fieldMapping).forEach(key => {
            if (fieldMapping[key]) {
              updated[key] = fieldMapping[key];
            }
          });
          return updated;
        });
        
        // Count filled fields for feedback
        const filledCount = Object.values(fieldMapping).filter(v => v).length;
        toast.success(`✅ ${filledCount} فیلد با موفقیت پر شد!`);
      } else {
        toast.warning("هوش مصنوعی نتوانست اطلاعاتی استخراج کند");
      }
      
      setShowVoiceModal(false);
      setAudioBlob(null);
    } catch (err) {
      console.error('AI Analysis Error:', err);
      const errorMsg = err.response?.data?.detail || err.message || 'خطای ناشناخته';
      toast.error(`خطا در آنالیز: ${errorMsg}`);
    } finally {
      setLoading(false);
    }
  };

  const pushLiveLocation = useCallback((latitude, longitude) => {
    if (!token || !latitude || !longitude) return;
    axios.post(`${API_URL}/promoter/location`, {
      latitude,
      longitude
    }, { headers: { Authorization: `Bearer ${token}` } })
    .catch(err => console.log("Location update failed:", err?.message || err));
  }, [token]);

  // Mapping سوپروایزر بر اساس نام تیم
  const supervisorMapping = {
    'تیم A': 'سوپروایزر تیم A',
    'تیم B': 'سوپروایزر تیم B',
    'تیم C': 'سوپروایزر تیم C'
  };

  // اگر کاربر لاگین است و نام پروموتر خالی است، مقدار را از user.full_name بگیر
  useEffect(() => {
    if (user && user.full_name) {
      setForm(prev => ({ ...prev, promoter_name: user.full_name }));
    }
    if (user && user.phone_number) {
      setForm(prev => ({ ...prev, row_number: user.phone_number }));
    }
    // مقدار team_name را از user.team_name بگیر (در اولین لاگین یا تغییر)
    const teamName = user?.team_name || '';
    const supervisorName = supervisorMapping[teamName] || '';
    setForm(prev => ({ 
      ...prev, 
      team_name: teamName,
      supervisor_name: supervisorName
    }));
  }, [user]);
  const [theme, setTheme] = useState(() => {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
  }, [theme]);

  useEffect(() => {
    if (token) {
      axios.get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${token}` } })
        .then(res => setUser(res.data))
        .catch(e => {
           setToken('');
           localStorage.removeItem('token');
        });
      // Fetch user tasks
      const fetchTasks = () => {
        axios.get(`${API_URL}/tasks/my`, { headers: { Authorization: `Bearer ${token}` } })
          .then(res => {
            const pendingCount = res.data.filter(t => t.status !== 'completed').length;
            const prevCount = prevTaskCountRef.current;
            
            // Check for new tasks
            if (prevCount > 0 && pendingCount > prevCount) {
              const newTasks = pendingCount - prevCount;
              setNewTaskCount(newTasks);
              toast.info(`${newTasks} وظیفه جدید دارید! 📋`, {
                position: "top-center",
                autoClose: 5000,
                icon: "📋"
              });
            }
            prevTaskCountRef.current = pendingCount;
            setMyTasks(res.data);
          })
          .catch(e => console.log('Error fetching tasks'));
      };
      
      fetchTasks(); // Initial fetch
      
      // Poll for new tasks every 30 seconds
      const interval = setInterval(fetchTasks, 30000);
      return () => clearInterval(interval);
    }
  }, [token]);

  const updateTaskStatus = async (taskId, status) => {
    try {
      await axios.put(`${API_URL}/tasks/${taskId}`, { status }, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("وضعیت وظیفه بروز شد");
      // Refresh tasks
      const res = await axios.get(`${API_URL}/tasks/my`, { headers: { Authorization: `Bearer ${token}` } });
      setMyTasks(res.data);
    } catch (e) {
      toast.error("خطا در بروزرسانی وظیفه");
    }
  };

  // ارسال موقعیت زنده هر 30 ثانیه
  useEffect(() => {
    if (!token || !user) return;
    
    const sendLocation = () => {
      if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
          (position) => {
            pushLiveLocation(position.coords.latitude, position.coords.longitude);
          },
          (error) => console.log("Geolocation error:", error),
          { enableHighAccuracy: true, timeout: 10000 }
        );
      }
    };

    sendLocation(); // ارسال اولیه
    const interval = setInterval(sendLocation, 30000); // هر 30 ثانیه
    
    return () => clearInterval(interval);
  }, [token, user, pushLiveLocation]);

  const toggleTheme = () => {
    setTheme(prev => prev === 'light' ? 'dark' : 'light');
  };

  const doLogin = async () => {
    setLoading(true);
    try {
      const loginData = {
        username: login.username,
        password: login.password
      };
      const res = await axios.post(`${API_URL}/auth/login`, loginData);
      setToken(res.data.access_token);
      localStorage.setItem('token', res.data.access_token);
      // اگر یوزر ادمین بود، ریدایرکت کن به /admin
      const userRes = await axios.get(`${API_URL}/auth/me`, { headers: { Authorization: `Bearer ${res.data.access_token}` } });
      if (userRes.data.is_admin) {
        navigate('/admin');
      }
    } catch (e) {
      toast.error("Login failed: " + (e.response?.data?.detail || e.message));
    } finally {
      setLoading(false);
    }
  };

  const doRegister = async () => {
    setLoading(true);
    try {
      await axios.post(`${API_URL}/auth/register`, login);
      toast.success("ثبت نام موفقیت آمیز بود. حالا وارد شوید.");
      setIsRegistering(false);
    } catch (e) {
      toast.error("Registration failed: " + (e.response?.data?.detail || e.message));
    } finally {
      setLoading(false);
    }
  };

  const validateForm = () => {
    // همه فیلدها اختیاری هستند - بدون نیاز به پر کردن هیچ فیلدی
    return true;
  };

  const resetLocationMeta = () => {
    setLocationMeta({ lat: null, lng: null, mapUrl: '', nearestStreet: '' });
  };

  const handleLocationInputChange = (value) => {
    setForm(prev => ({ ...prev, location: value }));
    if (locationMeta.lat || locationMeta.lng) {
      resetLocationMeta();
    }
  };

  const handleOpenReview = () => {
    if (!validateForm()) return;
    setShowReviewModal(true);
  };

  const handleUpdateForm = (updatedData) => {
    setForm(updatedData);
  };

  const handleFinalSubmit = async (finalData) => {
    setShowReviewModal(false);
    try {
      await axios.post(`${API_URL}/forms/submit`, finalData, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success("گزارش با موفقیت ثبت شد ✅");
      
      // Immediately update stats locally for instant feedback
      setStats(prev => ({
        today: prev.today + 1,
        week: prev.week + 1,
        total: prev.total + 1
      }));
      
      // Also fetch from server to ensure accuracy
      fetchStats();
      
      // Reset only row-specific fields, keep header fields
      setForm(prev => ({
        ...prev,
        row_number: String(Number(prev.row_number) + 1),
        time: new Date().toLocaleTimeString('en-GB', {hour: '2-digit', minute:'2-digit'}),
        location: '',
        address_floor: '',
        store_name: '',
        business_type: '',
        seller_number: '',
        online_shop_experience: '',
        seller_role: '',
        discount_amount: '',
        transaction_amount: '',
        note: '',
        online_shop_status: ''
      })); 
      resetLocationMeta();
    } catch (e) {
      toast.error("خطا در ثبت: " + (e.response?.data?.detail || e.message));
    }
  };

  const getLocation = () => {
    if (!navigator.geolocation) {
      toast.error("مرورگر شما از موقعیت مکانی پشتیبانی نمی‌کند.");
      return;
    }
    
    setLoading(true);
    toast.info("در حال دریافت موقعیت...");
    
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        try {
          const { latitude, longitude } = position.coords;
          const mapUrl = `https://maps.google.com/?q=${latitude},${longitude}`;
          let nearestStreet = '';
          try {
            const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${latitude}&lon=${longitude}&zoom=18&accept-language=fa`);
            if (response.ok) {
              const data = await response.json();
              const address = data?.address || {};
              nearestStreet = address.road || address.pedestrian || address.residential || address.neighbourhood || '';
              if (!nearestStreet && data?.display_name) {
                nearestStreet = data.display_name.split(',')[0];
              }
            }
          } catch (geoError) {
            console.log("Reverse geocode failed:", geoError);
          }

          setForm(prev => ({
            ...prev,
            location: mapUrl,
            address_floor: prev.address_floor || nearestStreet
          }));
          setLocationMeta({
            lat: latitude,
            lng: longitude,
            mapUrl,
            nearestStreet
          });
          pushLiveLocation(latitude, longitude);
          toast.success(nearestStreet ? `موقعیت ثبت شد (${nearestStreet}) ✅` : "موقعیت مکانی دریافت شد ✅");
        } finally {
          setLoading(false);
        }
      },
      (error) => {
        let errorMsg = "";
        switch(error.code) {
          case error.PERMISSION_DENIED:
            errorMsg = "⚠️ دسترسی به موقعیت رد شد. لطفاً از Google Maps لینک کپی کنید و دکمه 📋 را بزنید";
            break;
          case error.POSITION_UNAVAILABLE:
            errorMsg = "اطلاعات موقعیت در دسترس نیست - لینک Google Maps را کپی کنید";
            break;
          case error.TIMEOUT:
            errorMsg = "زمان درخواست به پایان رسید - لینک Google Maps را کپی کنید";
            break;
          default:
            errorMsg += error.message;
        }
        toast.error(errorMsg);
        setLoading(false);
      },
      { 
        enableHighAccuracy: true, 
        timeout: 15000,
        maximumAge: 0 
      }
    );
  };

  const locationDisplayValue = (locationMeta.lat && locationMeta.lng)
    ? `${locationMeta.lat.toFixed(5)}, ${locationMeta.lng.toFixed(5)}`
    : form.location;

  const ProfileModal = () => {
    const [profileData, setProfileData] = useState({
      full_name: user?.full_name || '',
      role: user?.role || '',
      phone_number: user?.phone_number || '',
      team_name: user?.team_name || '',
      profile_picture: user?.profile_picture || ''
    });
    // همگام‌سازی کامل profileData با user هنگام تغییر user
    useEffect(() => {
      setProfileData({
        full_name: user?.full_name || '',
        role: user?.role || '',
        phone_number: user?.phone_number || '',
        team_name: user?.team_name || '',
        profile_picture: user?.profile_picture || ''
      });
    }, [user]);
    const fileInputRef = useRef(null);

    const handleFileChange = async (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const formData = new FormData();
      formData.append("file", file);

      try {
        const res = await axios.post(`${API_URL}/upload/image`, formData, {
          headers: {
            "Content-Type": "multipart/form-data",
          },
        });
        setProfileData({ ...profileData, profile_picture: res.data.url });
        toast.success("عکس با موفقیت آپلود شد");
      } catch (err) {
        toast.error("خطا در آپلود عکس");
      }
    };

    const saveProfile = async () => {
      setLoading(true);
      try {
        // ارسال team_name به بک‌اند
        const res = await axios.put(`${API_URL}/auth/me`, {
          ...profileData,
          team_name: profileData.team_name
        }, { headers: { Authorization: `Bearer ${token}` } });
        setUser(res.data);
        // بروزرسانی سوپروایزر بر اساس تیم جدید
        const newSupervisor = supervisorMapping[profileData.team_name] || '';
        setForm(prev => ({ 
          ...prev, 
          team_name: profileData.team_name,
          supervisor_name: newSupervisor
        }));
        setShowProfile(false);
        toast.success("پروفایل بروز شد");
      } catch (e) {
        toast.error("خطا در بروزرسانی پروفایل");
      } finally {
        setLoading(false);
      }
    };

    return (
      <div className="modal-overlay">
        <div className="modal-content card">
          <div className="card-header" style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <h2>پروفایل کاربری</h2>
            <button onClick={() => setShowProfile(false)} className="icon-btn">✕</button>
          </div>
          <div className="form-group">
            <div style={{display:'flex', justifyContent:'center', marginBottom:'20px'}}>
               <div 
                  onClick={() => fileInputRef.current.click()}
                  style={{
                    width:'100px', height:'100px', borderRadius:'50%', background:'#eee', 
                    display:'flex', alignItems:'center', justifyContent:'center', overflow:'hidden', 
                    border:'2px solid var(--primary-color)', cursor: 'pointer', position: 'relative'
                  }}
                  title="برای تغییر عکس کلیک کنید"
               >
                  {profileData.profile_picture ? (
                    <img src={profileData.profile_picture} alt="Profile" style={{width:'100%', height:'100%', objectFit:'cover'}} />
                  ) : (
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" style={{width:'2rem', height:'2rem', color:'var(--text-muted)'}}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" />
                    </svg>
                  )}
                  <div style={{
                    position: 'absolute', bottom: 0, left: 0, right: 0, background: 'rgba(0,0,0,0.5)', 
                    color: 'white', fontSize: '0.7rem', textAlign: 'center', padding: '2px'
                  }}>
                    ویرایش
                  </div>
               </div>
               <input 
                 type="file" 
                 ref={fileInputRef} 
                 style={{display: 'none'}} 
                 accept="image/*"
                 onChange={handleFileChange}
               />
            </div>
            
            <input className="input-field" placeholder="نام و نام خانوادگی" value={profileData.full_name} onChange={e=>setProfileData({...profileData, full_name:e.target.value})} />
            <input className="input-field" placeholder="سمت (مثلا: پروموتر ارشد)" value={profileData.role} onChange={e=>setProfileData({...profileData, role:e.target.value})} />
            <input className="input-field" placeholder="شماره تماس" value={profileData.phone_number} onChange={e=>setProfileData({...profileData, phone_number:e.target.value})} />
            <select
              className="input-field"
              value={profileData.team_name}
              onChange={e => {
                setProfileData({ ...profileData, team_name: e.target.value });
                setForm(prev => ({ ...prev, team_name: e.target.value }));
              }}
            >
              <option value="">انتخاب نام تیم...</option>
              <option value="تیم A">تیم A</option>
              <option value="تیم B">تیم B</option>
              <option value="تیم C">تیم C</option>
            </select>
            
            <button onClick={saveProfile} className="btn btn-primary">ذخیره تغییرات</button>
          </div>
        </div>
      </div>
    );
  };

  // Tasks Modal for Promoters
  const TasksModal = () => {
    const priorityColors = { low: '#6b7280', normal: '#3b82f6', high: '#f97316', urgent: '#ef4444' };
    const priorityLabels = { low: 'پایین', normal: 'معمولی', high: 'بالا', urgent: 'فوری' };
    const statusColors = { pending: '#f97316', in_progress: '#3b82f6', completed: '#10b981' };
    const statusLabels = { pending: 'در انتظار', in_progress: 'در حال انجام', completed: 'تکمیل شده' };

    return (
      <div className="modal-overlay">
        <div className="modal-content card" style={{maxWidth: '600px', maxHeight: '80vh'}}>
          <div className="card-header" style={{display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <h2>📋 وظایف من</h2>
            <button onClick={() => setShowTasks(false)} className="icon-btn">✕</button>
          </div>
          <div className="form-group" style={{maxHeight: '60vh', overflowY: 'auto', padding: '10px'}}>
            {myTasks.length === 0 ? (
              <div style={{textAlign: 'center', padding: '60px 20px', color: 'var(--text-muted)'}}>
                <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="currentColor" style={{width: '80px', height: '80px', opacity: 0.3, margin: '0 auto 20px'}}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                </svg>
                <h3 style={{fontSize: '1.2rem', marginBottom: '10px'}}>وظیفه‌ای وجود ندارد</h3>
                <p style={{fontSize: '0.9rem'}}>در حال حاضر وظیفه‌ای برای شما تعریف نشده است</p>
              </div>
            ) : (
              <div style={{display: 'flex', flexDirection: 'column', gap: '12px'}}>
                {myTasks.map(task => (
                  <div key={task.id} style={{
                    padding: '15px',
                    border: '1px solid var(--input-border)',
                    borderRadius: 'var(--radius)',
                    background: task.status === 'completed' ? 'var(--bg-color)' : 'var(--card-bg)',
                    borderRight: `4px solid ${priorityColors[task.priority]}`,
                    opacity: task.status === 'completed' ? 0.7 : 1
                  }}>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '10px'}}>
                      <div>
                        <h4 style={{margin: 0, fontSize: '1rem', textDecoration: task.status === 'completed' ? 'line-through' : 'none'}}>{task.title}</h4>
                        {task.description && (
                          <p style={{margin: '5px 0 0', fontSize: '0.85rem', color: 'var(--text-muted)'}}>{task.description}</p>
                        )}
                      </div>
                      <span style={{
                        padding: '4px 10px',
                        borderRadius: '12px',
                        fontSize: '0.75rem',
                        background: `${statusColors[task.status]}20`,
                        color: statusColors[task.status],
                        whiteSpace: 'nowrap'
                      }}>
                        {statusLabels[task.status]}
                      </span>
                    </div>
                    <div style={{display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginTop: '10px'}}>
                      <div style={{display: 'flex', gap: '10px', fontSize: '0.8rem', color: 'var(--text-muted)'}}>
                        <span style={{
                          padding: '2px 8px',
                          borderRadius: '8px',
                          background: `${priorityColors[task.priority]}20`,
                          color: priorityColors[task.priority]
                        }}>
                          {priorityLabels[task.priority]}
                        </span>
                        {task.due_date && (
                          <span>📅 {new Date(task.due_date).toLocaleDateString('fa-IR')}</span>
                        )}
                      </div>
                      {task.status !== 'completed' && (
                        <div style={{display: 'flex', gap: '5px'}}>
                          {task.status === 'pending' && (
                            <button 
                              onClick={() => updateTaskStatus(task.id, 'in_progress')} 
                              className="btn btn-outline"
                              style={{padding: '5px 10px', fontSize: '0.8rem'}}
                            >
                              شروع
                            </button>
                          )}
                          <button 
                            onClick={() => updateTaskStatus(task.id, 'completed')} 
                            className="btn btn-success"
                            style={{padding: '5px 10px', fontSize: '0.8rem'}}
                          >
                            ✓ تکمیل
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  // حذف HistoryModal قدیمی داخل کامپوننت و استفاده از کامپوننت جدید

  const Logo = () => (
    <div className="header-left">
      <img src="/images/vuLogo.png" alt="Logo" className="app-logo" />
    </div>
  );

  const Header = () => (
    <div className="main-header">
      <div style={{display:'flex', alignItems:'center', gap:'10px'}}>
        <Logo />
        {token && user && (
           <div className="user-info" onClick={() => setShowProfile(true)}
            style={{
              cursor:'pointer',
              display:'flex',
              alignItems:'center',
              gap:'10px',
              marginRight:'10px',
              maxWidth: 160,
              minWidth: 0,
              overflow: 'hidden',
              flexShrink: 1
            }}>
             <div style={{width:'36px', height:'36px', borderRadius:'50%', background:'var(--bg-color)', overflow:'hidden', border:'2px solid var(--primary-color)'}}>
               {user.profile_picture ? <img src={user.profile_picture} style={{width:'100%', height:'100%', objectFit:'cover'}} /> : <div style={{width:'100%', height:'100%', display:'flex', alignItems:'center', justifyContent:'center', background:'var(--primary-light)'}}><svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="var(--primary-color)" style={{width:'20px', height:'20px'}}><path strokeLinecap="round" strokeLinejoin="round" d="M15.75 6a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0zM4.501 20.118a7.5 7.5 0 0114.998 0A17.933 17.933 0 0112 21.75c-2.676 0-5.216-.584-7.499-1.632z" /></svg></div>}
             </div>
             <div style={{display:'flex', flexDirection:'column', minWidth:0, overflow:'hidden'}}>
               <span style={{
                fontSize:'0.9rem', fontWeight:'bold',
                whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis',
                maxWidth: 100, direction:'ltr', textAlign:'left'
               }}>{(user.full_name || user.username)}</span>
               <span style={{fontSize:'0.75rem', opacity:0.8, whiteSpace:'nowrap', overflow:'hidden', textOverflow:'ellipsis', maxWidth: 100}}>{user.role || 'پروموتر'}</span>
             </div>
           </div>
        )}
      </div>
      <div className="header-actions">
        {token && user?.is_admin && (
          <button onClick={() => navigate('/admin')} className="icon-btn" title="پنل ادمین" style={{color: '#ff9800'}}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75m-3-7.036A11.959 11.959 0 013.598 6 11.99 11.99 0 003 9.749c0 5.592 3.824 10.29 9 11.623 5.176-1.332 9-6.03 9-11.622 0-1.31-.21-2.571-.598-3.751h-.152c-3.196 0-6.1-1.248-8.25-3.285z" />
            </svg>
          </button>
        )}
        {token && (
          <button onClick={() => { setShowTasks(true); setNewTaskCount(0); }} className="icon-btn" title="وظایف من" style={{ position: 'relative' }}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            {myTasks.filter(t => t.status !== 'completed').length > 0 && (
              <span className={`task-badge ${newTaskCount > 0 ? 'pulse-badge' : ''}`}>
                {myTasks.filter(t => t.status !== 'completed').length}
              </span>
            )}
          </button>
        )}
        {token && (
          <button onClick={() => setShowHistory(true)} className="icon-btn" title="تاریخچه">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
          </button>
        )}
        <button onClick={toggleTheme} className="icon-btn" title={theme === 'light' ? "حالت شب" : "حالت روز"}>
          {theme === 'light' ? (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
            </svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
            </svg>
          )}
        </button>
        {token && (
          <button onClick={() => {setToken(''); localStorage.removeItem('token');}} className="logout-btn">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor" style={{width:'18px', height:'18px'}}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
            </svg>
           <span className="logout-text">خروج</span>
          </button>
        )}
      </div>
    </div>
  );

  return (
    <>
      <ToastContainer position="top-center" rtl={true} />
      {loading && <AILoader message="در حال پردازش هوشمند..." />}
      <Routes>
        <Route path="/admin/login" element={<AdminLogin setToken={setToken} setUser={setUser} />} />
        <Route path="/admin" element={
          token && user?.is_admin ? (
            <AdminPanel token={token} user={user} onBack={() => navigate('/')} onLogout={() => { setToken(''); localStorage.removeItem('token'); setUser(null); navigate('/admin/login'); }} />
          ) : (
            <Navigate to="/admin/login" replace />
          )
        } />
        <Route path="/*" element={
          !token ? (
            <UserLogin 
              login={login} 
              setLogin={setLogin} 
              isRegistering={isRegistering} 
              setIsRegistering={setIsRegistering} 
              doLogin={doLogin} 
              doRegister={doRegister} 
              Header={Header} 
            />
          ) : (
            <>
              <Header />
              {showProfile && <ProfileModal />}
              
              {/* New History Modal */}
              <HistoryModal
                isOpen={showHistory}
                onClose={() => setShowHistory(false)}
                token={token}
                API_URL={API_URL}
                formatNumber={formatNumber}
                unformatNumber={unformatNumber}
                onToast={(type, msg) => toast[type](msg)}
              />
              
              {showTasks && <TasksModal />}
              
              {/* Review Modal */}
              <ReviewModal
                isOpen={showReviewModal}
                onClose={() => setShowReviewModal(false)}
                formData={form}
                onSubmit={handleFinalSubmit}
                onUpdate={handleUpdateForm}
                formatNumber={formatNumber}
                unformatNumber={unformatNumber}
              />
              
              <div className="container-full fade-in">
                {/* Stats Row */}
                <div className="stats-row">
                  <div className="stat-box">
                    <div className="stat-icon-wrapper stat-icon-today">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v6h4.5m4.5 0a9 9 0 11-18 0 9 9 0 0118 0z" />
                      </svg>
                    </div>
                    <div className="stat-content">
                      <div className="stat-value">{stats.today}</div>
                      <div className="stat-label">امروز</div>
                    </div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-icon-wrapper stat-icon-week">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0021 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
                      </svg>
                    </div>
                    <div className="stat-content">
                      <div className="stat-value">{stats.week}</div>
                      <div className="stat-label">این هفته</div>
                    </div>
                  </div>
                  <div className="stat-box">
                    <div className="stat-icon-wrapper stat-icon-total">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
                      </svg>
                    </div>
                    <div className="stat-content">
                      <div className="stat-value">{stats.total}</div>
                      <div className="stat-label">کل گزارش‌ها</div>
                    </div>
                  </div>
                </div>

                <div className="card">
                  <h2 className="form-title">فرم گزارش روزانه</h2>
                  
                  {/* Header Fields - 6 auto-filled fields - 2 columns on mobile */}
                  <div className="header-fields-grid auto-fields">
                    <div className="header-field">
                      <label className="field-label">تاریخ</label>
                      <DatePicker
                        calendar={persian}
                        locale={persian_fa}
                        value={form.date}
                        onChange={(date) => setForm({...form, date: date?.format?.() || ""})}
                        inputClass="field-value"
                        placeholder="تاریخ"
                        editable={false}
                        style={{width: '100%', textAlign: 'center'}}
                      />
                    </div>
                    <div className="header-field">
                      <label className="field-label">ساعت</label>
                      <div className="field-value">{form.time || '۰۰:۰۰'}</div>
                    </div>
                    <div className="header-field">
                      <label className="field-label">نام تیم</label>
                      <div className="field-value">{form.team_name || '---'}</div>
                    </div>
                    <div className="header-field">
                      <label className="field-label">سوپروایزر</label>
                      <div className="field-value">{form.supervisor_name || '---'}</div>
                    </div>
                    <div className="header-field">
                      <label className="field-label">پروموتر</label>
                      <div className="field-value">{form.promoter_name || user?.username || '---'}</div>
                    </div>
                    <div className="header-field">
                      <label className="field-label">شماره ردیف</label>
                      <div className="field-value">{form.row_number || '---'}</div>
                    </div>
                  </div>

                  {/* Form Body - 4 columns on desktop */}
                  <div className="form-body-single">
                    <div className="form-field location-field">
                      <label>لوکیشن</label>
                      <div className="location-input-group">
                        <input 
                          className="input-field" 
                          placeholder="لوکیشن" 
                          value={locationDisplayValue} 
                          onChange={e=>handleLocationInputChange(e.target.value)} 
                        />
                        <button 
                          type="button" 
                          onClick={getLocation} 
                          className="location-btn"
                          title="دریافت موقعیت فعلی"
                        >
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="white" style={{width:'18px', height:'18px'}}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                            <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                          </svg>
                        </button>
                      </div>
                      {/* Location Preview - inline inside location field */}
                      {locationMeta.lat && locationMeta.lng && (
                        <div className="location-preview" style={{display: 'flex', marginTop: '8px'}}>
                          <div className="location-coords" style={{fontSize: '0.7rem', marginBottom: '4px'}}>
                            <span>{locationMeta.lat.toFixed(4)}, {locationMeta.lng.toFixed(4)}</span>
                          </div>
                          <div className="location-actions" style={{display: 'flex', gap: '4px', flexWrap: 'wrap', marginRight: '10px'}}>
                            <button type="button" className="ghost-btn" style={{fontSize: '0.7rem', padding: '2px 6px'}} onClick={() => window.open(locationMeta.mapUrl, '_blank')}>
                              نقشه
                            </button>
                            <button 
                              type="button" 
                              className="ghost-btn"
                              style={{fontSize: '0.7rem', padding: '2px 6px'}}
                              onClick={() => {
                                if (!locationMeta.mapUrl) return;
                                const clipboardApi = navigator.clipboard;
                                if (!clipboardApi) {
                                  toast.info("کپی در دستگاه شما پشتیبانی نمی‌شود");
                                  return;
                                }
                                clipboardApi
                                  .writeText(locationMeta.mapUrl)
                                  .then(() => toast.success("لینک نقشه کپی شد"))
                                  .catch(() => toast.info("کپی در دستگاه شما پشتیبانی نمی‌شود"));
                              }}
                            >
                              کپی
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                    
                    <div className="form-field">
                      <label>خیابان / طبقه</label>
                      <input className="input-field" placeholder="خیابان / طبقه" value={form.address_floor} onChange={e=>setForm({...form, address_floor:e.target.value})} />
                    </div>
                    
                    <div className="form-field">
                      <label>نام یا پلاک فروشگاه</label>
                      <input className="input-field" placeholder="نام یا پلاک فروشگاه" value={form.store_name} onChange={e=>setForm({...form, store_name:e.target.value})} />
                    </div>
                    
                    <div className="form-field">
                      <label>نوع کسب و کار</label>
                      <select className="input-field" value={form.business_type} onChange={e=>setForm({...form, business_type:e.target.value})}>
                        <option value="">نوع کسب و کار...</option>
                        <option value="املاک">املاک</option>
                        <option value="وسایل نقلیه">وسایل نقلیه</option>
                        <option value="لوازم خانگی">لوازم خانگی</option>
                        <option value="خدمات کسب و کار">خدمات کسب و کار</option>
                        <option value="ورزش فرهنگ فراغت">ورزش فرهنگ فراغت</option>
                        <option value="لوازم شخصی">لوازم شخصی</option>
                        <option value="صنعتی اداری تجاری">صنعتی اداری تجاری</option>
                        <option value="موبایل و تبلت و لوازم">موبایل و تبلت و لوازم</option>
                        <option value="لوازم الکترونیکی">لوازم الکترونیکی</option>
                        <option value="استخدام">استخدام</option>
                      </select>
                    </div>

                    <div className="form-field">
                      <label>شماره فروشنده</label>
                      <input 
                        className="input-field" 
                        placeholder="شماره فروشنده" 
                        type="text"
                        inputMode="tel"
                        value={form.seller_number} 
                        onChange={e=>setForm({...form, seller_number:e.target.value})} 
                      />
                    </div>
                    
                    <div className="form-field">
                      <label>تجربه آنلاین شاپ</label>
                      <select className="input-field" value={form.online_shop_experience} onChange={e=>setForm({...form, online_shop_experience:e.target.value})}>
                        <option value="">تجربه آنلاین شاپ...</option>
                        <option value="دارد">دارد</option>
                        <option value="ندارد">ندارد</option>
                      </select>
                    </div>
                    
                    <div className="form-field">
                      <label>سمت</label>
                      <select className="input-field" value={form.seller_role} onChange={e=>setForm({...form, seller_role:e.target.value})}>
                        <option value="">سمت...</option>
                        <option value="فروشنده">فروشنده</option>
                        <option value="صاحب مغازه">صاحب مغازه</option>
                      </select>
                    </div>
                    
                    <div className="form-field">
                      <label>پکیج انتخابی</label>
                      <select className="input-field" value={form.online_shop_status || ''} onChange={e=>setForm({...form, online_shop_status:e.target.value})}>
                        <option value="">پکیج انتخابی...</option>
                        <option value="پکیج شماره 1">پکیج شماره 1</option>
                        <option value="پکیج شماره 2">پکیج شماره 2</option>
                        <option value="پکیج شماره 3">پکیج شماره 3</option>
                      </select>
                    </div>

                    <div className="form-field">
                      <label>درصد تخفیف</label>
                      <select className="input-field" value={form.discount_amount} onChange={e=>setForm({...form, discount_amount:e.target.value})}>
                        <option value="">درصد تخفیف...</option>
                        <option value="0">0%</option>
                        <option value="20">20%</option>
                        <option value="50">50%</option>
                        <option value="70">70%</option>
                        <option value="100">100%</option>
                      </select>
                    </div>
                    
                    <div className="form-field">
                      <label>مبلغ تراکنش (تومان)</label>
                      <input 
                        type="text" 
                        inputMode="numeric"
                        className="input-field" 
                        placeholder="مبلغ تراکنش (تومان)" 
                        value={formatNumber(form.transaction_amount)} 
                        onChange={e => {
                          const rawValue = unformatNumber(e.target.value);
                          setForm({...form, transaction_amount: rawValue});
                        }}
                      />
                    </div>
                    
                    <div className="form-field full-width">
                      <label>توضیحات</label>
                      <textarea 
                        className="input-field" 
                        placeholder="توضیحات" 
                        value={form.note} 
                        onChange={e=>setForm({...form, note:e.target.value})}
                        rows={3}
                      />
                    </div>
                    
                    <button onClick={handleOpenReview} className="btn btn-primary submit-btn full-width" style={{gridColumn: '1 / -1'}}>
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{width: '20px', height: '20px'}}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
                        <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                      </svg>
                      بررسی و ثبت
                    </button>
                  </div>
                </div>
              </div>
              
              {/* Voice Recording Modal */}
              {showVoiceModal && (
                <div className="modal-overlay">
                  <div className="modal-content card" style={{maxWidth: '400px', textAlign: 'center'}}>
                    <div className="card-header">
                      <h2>🎤 فایل صوتی ضبط شد</h2>
                    </div>
                    <div style={{padding: '20px'}}>
                      {audioBlob && (
                        <div style={{marginBottom: '20px'}}>
                          <audio controls src={URL.createObjectURL(audioBlob)} style={{width: '100%'}} />
                          <p style={{marginTop: '10px', color: 'var(--text-muted)', fontSize: '0.9rem'}}>
                            مدت ضبط: {formatTime(recordingTime)}
                          </p>
                        </div>
                      )}
                      <p style={{marginBottom: '20px', color: 'var(--text-secondary)'}}>
                        با ارسال به AI، محتوای صوتی آنالیز شده و فرم پر می‌شود
                      </p>
                      <div style={{display: 'flex', gap: '10px', justifyContent: 'center'}}>
                        <button onClick={sendVoiceToAI} className="btn btn-primary">
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{width: '18px', height: '18px'}}>
                            <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456z" />
                          </svg>
                          ارسال به AI
                        </button>
                        <button onClick={cancelRecording} className="btn btn-outline">لغو</button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
              
              {/* Enhanced Floating Voice Record Button with AI Animation */}
              <button 
                onClick={isRecording ? stopRecording : startRecording}
                className={`voice-record-btn ${isRecording ? 'recording' : ''} ${loading ? 'processing' : ''}`}
                title={isRecording ? 'پایان ضبط' : 'ضبط صدا با AI'}
              >
                {loading ? (
                  /* AI Processing Animation */
                  <div className="ai-processing-container">
                    <div className="ai-orbit ai-orbit-1"></div>
                    <div className="ai-orbit ai-orbit-2"></div>
                    <div className="ai-orbit ai-orbit-3"></div>
                    <div className="ai-core"></div>
                    <div className="ai-particles">
                      <div className="ai-particle"></div>
                      <div className="ai-particle"></div>
                      <div className="ai-particle"></div>
                      <div className="ai-particle"></div>
                      <div className="ai-particle"></div>
                      <div className="ai-particle"></div>
                    </div>
                  </div>
                ) : isRecording ? (
                  /* Recording Animation */
                  <>
                    <div className="sound-waves">
                      <div className="sound-wave-bar"></div>
                      <div className="sound-wave-bar"></div>
                      <div className="sound-wave-bar"></div>
                      <div className="sound-wave-bar"></div>
                      <div className="sound-wave-bar"></div>
                    </div>
                    <span className="recording-timer">{formatTime(recordingTime)}</span>
                  </>
                ) : (
                  /* Default Mic Icon */
                  <>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="white" style={{width: '28px', height: '28px'}}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 18.75a6 6 0 006-6v-1.5m-6 7.5a6 6 0 01-6-6v-1.5m6 7.5v3.75m-3.75 0h7.5M12 15.75a3 3 0 01-3-3V4.5a3 3 0 116 0v8.25a3 3 0 01-3 3z" />
                    </svg>
                    <span className="ai-label">AI</span>
                  </>
                )}
              </button>
            </>
          )
        } />
      </Routes>
    </>
  );
}

export default App;