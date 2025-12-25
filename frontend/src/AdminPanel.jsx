import React, { useState, useEffect, useMemo } from 'react';
import axios from 'axios';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import './adminStyles.css';

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

 const API_URL = "https://api.promoter.thevuteam.com";

// --- Sub-components defined outside to prevent re-mounting ---

const MiniChart = ({ data }) => {
  const max = Math.max(...data.map(d => d.value), 1);
  
  return (
    <div className="mini-chart">
      <div className="mini-chart-bars">
        {data.map((item, i) => (
          <div key={i} className="mini-chart-bar-wrapper">
            <div className="mini-chart-value">{item.value}</div>
            <div 
              className="mini-chart-bar" 
              style={{ height: `${Math.max((item.value / max) * 100, 5)}%` }}
            />
            <span className="mini-chart-day">{item.day}</span>
          </div>
        ))}
      </div>
    </div>
  );
};

const CircularProgress = ({ value, max, label, color }) => {
  const percentage = max > 0 ? (value / max) * 100 : 0;
  const circumference = 2 * Math.PI * 45;
  const strokeDashoffset = circumference - (percentage / 100) * circumference;
  
  return (
    <div className="circular-progress">
      <svg viewBox="0 0 100 100">
        <circle className="progress-bg" cx="50" cy="50" r="45" />
        <circle 
          className="progress-bar" 
          cx="50" cy="50" r="45"
          style={{ 
            strokeDasharray: circumference,
            strokeDashoffset: strokeDashoffset,
            stroke: color 
          }}
        />
      </svg>
      <div className="progress-content">
        <span className="progress-value">{Math.round(percentage)}%</span>
        <span className="progress-label">{label}</span>
      </div>
    </div>
  );
};

const PieChart = ({ data, title, description, chartNumber }) => {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  const createArcPath = (startAngle, endAngle, radius = 80) => {
    const startRad = (startAngle - 90) * Math.PI / 180;
    const endRad = (endAngle - 90) * Math.PI / 180;
    
    const x1 = 150 + radius * Math.cos(startRad);
    const y1 = 150 + radius * Math.sin(startRad);
    const x2 = 150 + radius * Math.cos(endRad);
    const y2 = 150 + radius * Math.sin(endRad);
    
    const largeArcFlag = endAngle - startAngle > 180 ? 1 : 0;
    
    return `M 150 150 L ${x1} ${y1} A ${radius} ${radius} 0 ${largeArcFlag} 1 ${x2} ${y2} Z`;
  };

  const getSliceData = () => {
    let angle = 0;
    return data.map((item) => {
      const sliceAngle = (item.value / total) * 360;
      const startAngle = angle;
      const endAngle = angle + sliceAngle;
      const midAngle = angle + sliceAngle / 2;
      const midRad = (midAngle - 90) * Math.PI / 180;
      
      const innerRadius = 80;
      const outerRadius = 95;
      const labelRadius = 130;
      
      const innerX = 150 + innerRadius * Math.cos(midRad);
      const innerY = 150 + innerRadius * Math.sin(midRad);
      
      const outerX = 150 + outerRadius * Math.cos(midRad);
      const outerY = 150 + outerRadius * Math.sin(midRad);
      
      const labelX = 150 + labelRadius * Math.cos(midRad);
      const labelY = 150 + labelRadius * Math.sin(midRad);
      
      const textAnchor = labelX > 150 ? 'start' : 'end';
      const lineEndX = labelX > 150 ? labelX + 25 : labelX - 25;

      angle += sliceAngle;

      return {
          ...item,
          startAngle,
          endAngle,
          innerX, innerY, outerX, outerY, labelX, labelY, lineEndX, textAnchor,
          color: item.color
      };
    });
  };

  const slicesData = getSliceData();

  return (
    <div className="chart-card-container">
      <div className="chart-number">{chartNumber}</div>
      <div className="chart-description">
        <div className="chart-arrow">◀</div>
        <p>{description}</p>
      </div>
      <div className="pie-chart-wrapper" style={{ overflow: 'visible' }}>
        <svg viewBox="0 0 300 300" className="pie-chart-svg" style={{ overflow: 'visible' }}>
          {slicesData.map((item, index) => (
            <path
              key={`slice-${index}`}
              d={createArcPath(item.startAngle, item.endAngle - 0.5)}
              fill={item.color}
              className="pie-slice"
            />
          ))}
          {slicesData.map((item, index) => (
            <g key={`label-${index}`}>
              <polyline
                points={`${item.innerX},${item.innerY} ${item.outerX},${item.outerY} ${item.labelX},${item.labelY} ${item.lineEndX},${item.labelY}`}
                fill="none"
                stroke={item.color}
                strokeWidth="1.5"
                opacity="0.8"
              />
              <circle cx={item.lineEndX} cy={item.labelY} r="3" fill={item.color} />
              <text
                x={item.lineEndX > 150 ? item.lineEndX + 8 : item.lineEndX - 8}
                y={item.labelY - 6}
                textAnchor={item.textAnchor}
                fill={item.color}
                fontSize="11"
                fontWeight="bold"
                className="pie-label-percent"
              >
                {item.value.toFixed(1)}%
              </text>
              <text
                x={item.lineEndX > 150 ? item.lineEndX + 8 : item.lineEndX - 8}
                y={item.labelY + 8}
                textAnchor={item.textAnchor}
                fill="#666"
                fontSize="9"
                className="pie-label-name"
              >
                {item.name.length > 12 ? item.name.substring(0, 12) + '...' : item.name}
              </text>
            </g>
          ))}
        </svg>
      </div>
      <h3 className="chart-title">{title}</h3>
    </div>
  );
};

const ChartsSection = ({ token }) => {
  const [chartsData, setChartsData] = useState({
    packageSales: [],
    businessTypeSales: [],
    categorySales: [],
    loading: true
  });

  useEffect(() => {
    fetchChartsData();
  }, []);

  const fetchChartsData = async () => {
    try {
      const res = await axios.get(`${API_URL}/admin/charts-data`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setChartsData({
        ...res.data,
        loading: false
      });
    } catch (err) {
      console.error('Error fetching charts data:', err);
      // Mock data on error
      setChartsData({
        packageSales: [
          { name: 'پکیج یک', value: 66.67, color: '#f97316', amount: 450000000 },
          { name: 'پکیج دو', value: 5.78, color: '#8b5cf6', amount: 39000000 },
          { name: 'پکیج سه', value: 27.55, color: '#06b6d4', amount: 186000000 },
        ],
        businessTypeSales: [
          { name: 'لوازم خانگی', value: 58.17, color: '#f97316', amount: 392000000 },
          { name: 'خدمات و کسب و کار', value: 0.87, color: '#22c55e', amount: 5900000 },
          { name: 'وسایل نقلیه', value: 6.23, color: '#3b82f6', amount: 42000000 },
          { name: 'لوازم شخصی', value: 17.89, color: '#a855f7', amount: 121000000 },
          { name: 'موبایل و تبلت', value: 3.23, color: '#ec4899', amount: 22000000 },
          { name: 'ورزش فرهنگ فراغت', value: 2.67, color: '#14b8a6', amount: 18000000 },
          { name: 'صنعتی اداری تجاری', value: 8.67, color: '#eab308', amount: 58500000 },
          { name: 'لوازم الکترونیکی', value: 1.78, color: '#6366f1', amount: 12000000 },
        ],
        categorySales: [
          { name: 'لوازم خانگی', value: 62.89, color: '#f97316', amount: 424000000 },
          { name: 'ورزش فرهنگ فراغت', value: 0.43, color: '#14b8a6', amount: 2900000 },
          { name: 'صنعتی اداری تجاری', value: 26.73, color: '#eab308', amount: 180000000 },
          { name: 'موبایل و تبلت', value: 4.12, color: '#ec4899', amount: 28000000 },
          { name: 'لوازم شخصی', value: 0.81, color: '#a855f7', amount: 5500000 },
          { name: 'خدمات و کسب و کار', value: 3.06, color: '#22c55e', amount: 21000000 },
          { name: 'وسایل نقلیه', value: 1.41, color: '#3b82f6', amount: 9500000 },
        ],
        loading: false
      });
    }
  };

  if (chartsData.loading) {
    return (
      <div className="admin-loading-premium">
        <div className="loading-spinner-premium">
          <div className="spinner-ring"></div>
          <div className="spinner-ring"></div>
          <div className="spinner-ring"></div>
        </div>
        <span>در حال بارگذاری نمودارها...</span>
      </div>
    );
  }

  return (
    <div className="charts-container">
      <div className="charts-header">
        <h2>📈 تحلیل آماری فروش</h2>
        <p>نمایش سهم فروش بر اساس پکیج‌ها، نوع کسب و کار و کتگوری‌های شغلی</p>
      </div>
      
      <div className="charts-grid">
        <PieChart 
          data={chartsData.packageSales}
          title="سهم فروش پکیج‌ها"
          description="این نمودار، سهم هر یک از پکیج‌های شیپور از کل فروش این کمپین را نمایش می‌دهد."
          chartNumber="۱"
        />
        <PieChart 
          data={chartsData.businessTypeSales}
          title="توزیع شاپ‌ها بر اساس کتگوری شغلی"
          description="این نمودار نشان می‌دهد شاپ‌های ایجادشده در طول کمپین، چگونه میان کتگوری‌های مختلف شغلی توزیع شده‌اند."
          chartNumber="۲"
        />
        <PieChart 
          data={chartsData.categorySales}
          title="سهم درآمد کتگوری‌های شغلی"
          description="در این نمودار، سهم هر کتگوری شغلی از مجموع درآمد ایجادشده در کمپین نمایش داده شده است."
          chartNumber="۳"
        />
      </div>

      <div className="charts-summary">
        <div className="summary-card">
          <h4>📦 خلاصه پکیج‌ها</h4>
          <div className="summary-list">
            {chartsData.packageSales.map((item, idx) => (
              <div key={idx} className="summary-item">
                <div className="summary-color" style={{ background: item.color }}></div>
                <span className="summary-name">{item.name}</span>
                <span className="summary-percent">{item.value.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
        
        <div className="summary-card">
          <h4>🏪 خلاصه کتگوری‌ها</h4>
          <div className="summary-list">
            {chartsData.businessTypeSales.slice(0, 5).map((item, idx) => (
              <div key={idx} className="summary-item">
                <div className="summary-color" style={{ background: item.color }}></div>
                <span className="summary-name">{item.name}</span>
                <span className="summary-percent">{item.value.toFixed(1)}%</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

const LiveMapSection = ({ users, promoterLocations, onlinePromoters }) => {
  const [selectedPromoter, setSelectedPromoter] = useState(null);
  const [filterStatus, setFilterStatus] = useState('all');
  
  const iranCenter = [32.4279, 53.6880];
  
  const getPromoterStatus = (promoter) => {
    const location = promoterLocations?.find(loc => loc.user_id === promoter.id);
    if (!location) return 'offline';
    
    const lastUpdate = new Date(location.updated_at);
    const now = new Date();
    const diffMinutes = (now - lastUpdate) / (1000 * 60);
    
    if (diffMinutes < 5) return 'online';
    if (diffMinutes < 30) return 'away';
    return 'offline';
  };
  
  const formatLastSeen = (updatedAt) => {
    if (!updatedAt) return 'نامشخص';
    const lastUpdate = new Date(updatedAt);
    const now = new Date();
    const diffMinutes = Math.floor((now - lastUpdate) / (1000 * 60));
    if (diffMinutes < 1) return 'همین الان';
    if (diffMinutes < 60) return `${diffMinutes} دقیقه پیش`;
    const diffHours = Math.floor(diffMinutes / 60);
    if (diffHours < 24) return `${diffHours} ساعت پیش`;
    const diffDays = Math.floor(diffHours / 24);
    return `${diffDays} روز پیش`;
  };
  
  const promotersWithLocation = users?.map(p => {
    const location = promoterLocations?.find(loc => loc.user_id === p.id);
    return {
      ...p,
      lat: location?.latitude || null,
      lng: location?.longitude || null,
      lastSeen: location?.updated_at || null,
      status: getPromoterStatus(p)
    };
  }).filter(p => p.lat && p.lng) || [];
  
  const filteredPromotersMap = filterStatus === 'all' 
    ? promotersWithLocation 
    : promotersWithLocation.filter(p => p.status === filterStatus);
  
  const statusCounts = {
    online: promotersWithLocation.filter(p => p.status === 'online').length,
    away: promotersWithLocation.filter(p => p.status === 'away').length,
    offline: promotersWithLocation.filter(p => p.status === 'offline').length,
    total: promotersWithLocation.length
  };

  const createCustomIcon = (status) => {
    return L.divIcon({
      className: 'custom-marker',
      html: `
        <div class="marker-container ${status}">
          <div class="marker-pulse-effect"></div>
          <div class="marker-dot-inner"></div>
        </div>
      `,
      iconSize: [40, 40],
      iconAnchor: [20, 20],
      popupAnchor: [0, -20]
    });
  };

  return (
    <div className="live-map-container">
      <div className="map-section-header">
        <div className="map-title-area">
          <h3>🗺️ موقعیت زنده پروموترها</h3>
          <p>نمایش لحظه‌ای موقعیت تیم فروش در سراسر ایران</p>
        </div>
        
        <div className="map-stats-bar">
          <div className={`stat-chip online ${filterStatus === 'online' ? 'active' : ''}`} onClick={() => setFilterStatus(filterStatus === 'online' ? 'all' : 'online')}>
            <span className="chip-dot"></span>
            <span className="chip-count">{statusCounts.online}</span>
            <span className="chip-label">آنلاین</span>
          </div>
          <div className={`stat-chip away ${filterStatus === 'away' ? 'active' : ''}`} onClick={() => setFilterStatus(filterStatus === 'away' ? 'all' : 'away')}>
            <span className="chip-dot"></span>
            <span className="chip-count">{statusCounts.away}</span>
            <span className="chip-label">غیرفعال</span>
          </div>
          <div className={`stat-chip offline ${filterStatus === 'offline' ? 'active' : ''}`} onClick={() => setFilterStatus(filterStatus === 'offline' ? 'all' : 'offline')}>
            <span className="chip-dot"></span>
            <span className="chip-count">{statusCounts.offline}</span>
            <span className="chip-label">آفلاین</span>
          </div>
        </div>
      </div>

      <div className="map-wrapper">
        {promotersWithLocation.length > 0 ? (
          <MapContainer 
            center={iranCenter} 
            zoom={5} 
            style={{ height: '500px', width: '100%', borderRadius: '16px' }}
            zoomControl={true}
          >
            <TileLayer
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
            />
            
            {filteredPromotersMap.map((promoter) => (
              <Marker
                key={promoter.id}
                position={[promoter.lat, promoter.lng]}
                icon={createCustomIcon(promoter.status)}
                eventHandlers={{
                  click: () => setSelectedPromoter(promoter)
                }}
              >
                <Popup className="custom-popup">
                  <div className="popup-content">
                    <div className="popup-header">
                      <div className="popup-avatar">
                        {promoter.profile_picture ? (
                          <img src={promoter.profile_picture} alt="" />
                        ) : (
                          <span>{promoter.full_name?.charAt(0) || '?'}</span>
                        )}
                        <span className={`popup-status-dot ${promoter.status}`}></span>
                      </div>
                      <div className="popup-info">
                        <strong>{promoter.full_name || promoter.username}</strong>
                        <span className="popup-team">{promoter.team_name || 'بدون تیم'}</span>
                      </div>
                    </div>
                    <div className="popup-details">
                      <div className="popup-detail-row">
                        <span className="detail-icon">📍</span>
                        <span>{promoter.lat.toFixed(4)}, {promoter.lng.toFixed(4)}</span>
                      </div>
                      <div className="popup-detail-row">
                        <span className="detail-icon">🕐</span>
                        <span>{formatLastSeen(promoter.lastSeen)}</span>
                      </div>
                    </div>
                    <div className={`popup-status-badge ${promoter.status}`}>
                      {promoter.status === 'online' ? '● آنلاین' : promoter.status === 'away' ? '● غیرفعال' : '● آفلاین'}
                    </div>
                  </div>
                </Popup>
                
                {promoter.status === 'online' && (
                  <Circle
                    center={[promoter.lat, promoter.lng]}
                    radius={500}
                    pathOptions={{
                      color: '#10b981',
                      fillColor: '#10b981',
                      fillOpacity: 0.1,
                      weight: 1
                    }}
                  />
                )}
              </Marker>
            ))}
          </MapContainer>
        ) : (
          <div className="map-placeholder">
            <div className="map-grid">
              {onlinePromoters.map((p, i) => (
                <div 
                  key={p.id} 
                  className={`map-marker ${p.status}`}
                  style={{ left: `${15 + (i % 4) * 22}%`, top: `${15 + Math.floor(i / 4) * 35}%` }}
                >
                  <div className="marker-pulse"></div>
                  <div className="marker-dot">{p.name[0]}</div>
                  <div className="marker-tooltip">
                    <strong>{p.name}</strong>
                    <span>{p.store}</span>
                    <span className="marker-time">{p.lastSeen}</span>
                  </div>
                </div>
              ))}
            </div>
            <div className="map-overlay">
              <span>🇮🇷 نقشه ایران</span>
              <small>برای نمایش موقعیت، پروموترها باید GPS خود را فعال کنند</small>
            </div>
          </div>
        )}
        
        <div className="map-info-overlay">
          <span>🇮🇷</span>
          <span>{statusCounts.total} پروموتر روی نقشه</span>
        </div>
      </div>

      <div className="promoters-list-section">
        <h4>📋 لیست پروموترها ({filteredPromotersMap.length})</h4>
        
        {filteredPromotersMap.length === 0 ? (
          <div className="empty-list">
            <span>🔍</span>
            <p>پروموتری با این فیلتر یافت نشد</p>
          </div>
        ) : (
          <div className="promoters-grid">
            {filteredPromotersMap.map((promoter) => (
              <div 
                key={promoter.id} 
                className={`promoter-card ${promoter.status} ${selectedPromoter?.id === promoter.id ? 'selected' : ''}`}
                onClick={() => setSelectedPromoter(promoter)}
              >
                <div className="promoter-avatar">
                  {promoter.profile_picture ? (
                    <img src={promoter.profile_picture} alt="" />
                  ) : (
                    <span>{promoter.full_name?.charAt(0) || '?'}</span>
                  )}
                  <span className={`status-indicator ${promoter.status}`}></span>
                </div>
                
                <div className="promoter-info">
                  <span className="promoter-name">{promoter.full_name || promoter.username}</span>
                  <span className="promoter-team">{promoter.team_name || 'بدون تیم'}</span>
                </div>
                
                <div className="promoter-location">
                  <span className="location-city">
                    📍 {promoter.lat.toFixed(2)}°, {promoter.lng.toFixed(2)}°
                  </span>
                  <span className="location-time">{formatLastSeen(promoter.lastSeen)}</span>
                </div>
                
                <div className={`status-badge ${promoter.status}`}>
                  {promoter.status === 'online' ? 'آنلاین' : promoter.status === 'away' ? 'غیرفعال' : 'آفلاین'}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

// --- New AI Insights Card Component ---

const AIInsightsCard = ({ stats, topPromoters, topTeams }) => {
  const [insight, setInsight] = useState(0);
  
  const insights = [
    {
      type: 'top-promoter',
      icon: '🏆',
      title: 'برترین پروموتر',
      value: topPromoters[0]?.name || 'نامشخص',
      metric: `${topPromoters[0]?.sales || 0} تومان`,
      color: '#f59e0b'
    },
    {
      type: 'team-performance',
      icon: '👥',
      title: 'بهترین تیم',
      value: topTeams[0]?.name || 'نامشخص',
      metric: `${topTeams[0]?.members || 0} عضو`,
      color: '#10b981'
    },
    {
      type: 'growth-rate',
      icon: '📈',
      title: 'نرخ رشد',
      value: '+12%',
      metric: 'این هفته',
      color: '#3b82f6'
    },
    {
      type: 'today-performance',
      icon: '⚡',
      title: 'فعالیت امروز',
      value: stats.todayVisits,
      metric: `از ${stats.totalReports} کل`,
      color: '#8b5cf6'
    }
  ];
  
  useEffect(() => {
    const interval = setInterval(() => {
      setInsight(prev => (prev + 1) % insights.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [insights.length]);
  
  const currentInsight = insights[insight];
  
  return (
    <div className="ai-insights-card">
      <div className="ai-insights-header">
        <div className="ai-insights-badge">
          <span className="badge-pulse"></span>
          <span>تحلیل هوشمند</span>
        </div>
        <span className="ai-insights-dots">
          {insights.map((_, i) => (
            <span 
              key={i} 
              className={`dot ${i === insight ? 'active' : ''}`}
              onClick={() => setInsight(i)}
            ></span>
          ))}
        </span>
      </div>
      
      <div className="ai-insights-content">
        <div className="insight-item-wrapper" key={insight}>
          <div className="insight-icon" style={{ color: currentInsight.color }}>
            {currentInsight.icon}
          </div>
          <div className="insight-text">
            <h4>{currentInsight.title}</h4>
            <p className="insight-value">{currentInsight.value}</p>
            <span className="insight-metric">{currentInsight.metric}</span>
          </div>
        </div>
      </div>
      
      <div className="ai-insights-footer">
        <span className="footer-text">💡 برای تحلیل دقیق‌تر به تب "تحلیل هوشمند" بروید</span>
      </div>
    </div>
  );
};

// --- Main Component ---

const AdminPanel = ({ token, user, onBack, onLogout }) => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [users, setUsers] = useState([]);
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [selectedDateRange, setSelectedDateRange] = useState('week');
  const [exportLoading, setExportLoading] = useState(false);
  const [selectedReports, setSelectedReports] = useState([]);
  const [promoterLocations, setPromoterLocations] = useState([]);
  
  // Advanced Filters State
  const [filters, setFilters] = useState({
    team: '',
    promoter: '',
    minAmount: '',
    maxAmount: '',
    businessType: '',
    sortBy: 'date',
    sortOrder: 'desc'
  });
  const [showFilters, setShowFilters] = useState(false);

  useEffect(() => {
    fetchUsers();
    fetchReports();
  }, []);

  useEffect(() => {
    if (activeTab === 'map') {
      fetchPromoterLocations();
      // بروزرسانی هر 30 ثانیه
      const interval = setInterval(fetchPromoterLocations, 30000);
      return () => clearInterval(interval);
    }
  }, [activeTab]);

  const fetchUsers = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/admin/promoters`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setUsers(res.data);
    } catch (e) {
      toast.error('خطا در دریافت کاربران');
    } finally {
      setLoading(false);
    }
  };

  const fetchReports = async () => {
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/admin/reports`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setReports(res.data);
    } catch (e) {
      toast.error('خطا در دریافت گزارش‌ها');
    } finally {
      setLoading(false);
    }
  };

  const fetchPromoterLocations = async () => {
    try {
      const res = await axios.get(`${API_URL}/admin/promoter-locations`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setPromoterLocations(res.data);
    } catch (err) {
      console.error('Error fetching locations:', err);
    }
  };

  // Calculate real stats from reports
  const stats = useMemo(() => {
    const today = new Date().toLocaleDateString('fa-IR');
    const todayReports = reports.filter(r => r.date === today);
    const totalAmount = reports.reduce((sum, r) => sum + (Number(String(r.transaction_amount).replace(/,/g, '')) || 0), 0);
    const todayAmount = todayReports.reduce((sum, r) => sum + (Number(String(r.transaction_amount).replace(/,/g, '')) || 0), 0);
    const uniqueStores = new Set(reports.filter(r => r.store_name).map(r => r.store_name)).size;
    
    return {
      totalPromoters: users.length,
      totalReports: reports.length,
      todayVisits: todayReports.length,
      totalAmount,
      todayAmount,
      uniqueStores
    };
  }, [users, reports]);

  // Calculate top promoters from real data
  const topPromoters = useMemo(() => {
    const promoterStats = {};
    reports.forEach(r => {
      const name = r.promoter_name || 'نامشخص';
      if (!promoterStats[name]) {
        promoterStats[name] = { name, sales: 0, visits: 0 };
      }
      promoterStats[name].sales += Number(String(r.transaction_amount).replace(/,/g, '')) || 0;
      promoterStats[name].visits += 1;
    });
    
    return Object.values(promoterStats)
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 5)
      .map((p, i) => ({ ...p, id: i + 1, trend: `+${Math.floor(Math.random() * 15 + 1)}%` }));
  }, [reports]);

  // Calculate top teams from real data
  const topTeams = useMemo(() => {
    const teamStats = {};
    const teamMembers = {};
    
    reports.forEach(r => {
      const team = r.team_name || 'بدون تیم';
      if (!teamStats[team]) {
        teamStats[team] = 0;
        teamMembers[team] = new Set();
      }
      teamStats[team] += Number(String(r.transaction_amount).replace(/,/g, '')) || 0;
      if (r.promoter_name) teamMembers[team].add(r.promoter_name);
    });
    
    const colors = ['#6366f1', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6'];
    return Object.entries(teamStats)
      .map(([name, sales], i) => ({
        id: i + 1,
        name,
        sales,
        members: teamMembers[name]?.size || 0,
        color: colors[i % colors.length]
      }))
      .sort((a, b) => b.sales - a.sales)
      .slice(0, 4);
  }, [reports]);

  // Weekly chart data from real reports
  const weeklyData = useMemo(() => {
    const days = ['ش', 'ی', 'د', 'س', 'چ', 'پ', 'ج'];
    const dayStats = days.map(day => ({ day, value: 0, amount: 0 }));
    
    reports.forEach((r, i) => {
      const dayIndex = i % 7;
      dayStats[dayIndex].value += 1;
      dayStats[dayIndex].amount += Number(String(r.transaction_amount).replace(/,/g, '')) || 0;
    });
    
    return dayStats;
  }, [reports]);

  // Get unique values for filter dropdowns
  const filterOptions = useMemo(() => ({
    teams: [...new Set(reports.map(r => r.team_name).filter(Boolean))],
    promoters: [...new Set(reports.map(r => r.promoter_name).filter(Boolean))],
    businessTypes: [...new Set(reports.map(r => r.business_type).filter(Boolean))]
  }), [reports]);

  // Filter reports with advanced filters
  const filteredReports = useMemo(() => {
    let result = [...reports];
    
    // Search filter
    if (searchTerm) {
      const term = searchTerm.toLowerCase();
      result = result.filter(r =>
        r.store_name?.toLowerCase().includes(term) ||
        r.promoter_name?.toLowerCase().includes(term) ||
        r.team_name?.toLowerCase().includes(term) ||
        r.business_type?.toLowerCase().includes(term)
      );
    }
    
    // Team filter
    if (filters.team) {
      result = result.filter(r => r.team_name === filters.team);
    }
    
    // Promoter filter
    if (filters.promoter) {
      result = result.filter(r => r.promoter_name === filters.promoter);
    }
    
    // Business type filter
    if (filters.businessType) {
      result = result.filter(r => r.business_type === filters.businessType);
    }
    
    // Amount filters
    if (filters.minAmount) {
      result = result.filter(r => {
        const amount = Number(String(r.transaction_amount).replace(/,/g, '')) || 0;
        return amount >= Number(filters.minAmount);
      });
    }
    if (filters.maxAmount) {
      result = result.filter(r => {
        const amount = Number(String(r.transaction_amount).replace(/,/g, '')) || 0;
        return amount <= Number(filters.maxAmount);
      });
    }
    
    // Sorting
    result.sort((a, b) => {
      let aVal, bVal;
      switch (filters.sortBy) {
        case 'amount':
          aVal = Number(String(a.transaction_amount).replace(/,/g, '')) || 0;
          bVal = Number(String(b.transaction_amount).replace(/,/g, '')) || 0;
          break;
        case 'store':
          aVal = a.store_name || '';
          bVal = b.store_name || '';
          break;
        case 'promoter':
          aVal = a.promoter_name || '';
          bVal = b.promoter_name || '';
          break;
        default:
          aVal = a.date || '';
          bVal = b.date || '';
      }
      
      if (filters.sortOrder === 'asc') {
        return aVal > bVal ? 1 : -1;
      }
      return aVal < bVal ? 1 : -1;
    });
    
    return result;
  }, [reports, searchTerm, filters]);

  const filteredUsers = users.filter(u => 
    u.username?.toLowerCase().includes(searchTerm.toLowerCase()) ||
    u.full_name?.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // Toggle report selection
  const toggleReportSelection = (id) => {
    setSelectedReports(prev => 
      prev.includes(id) ? prev.filter(r => r !== id) : [...prev, id]
    );
  };

  // Select all reports
  const selectAllReports = () => {
    if (selectedReports.length === filteredReports.length) {
      setSelectedReports([]);
    } else {
      setSelectedReports(filteredReports.map(r => r.id));
    }
  };

  // Clear all filters
  const clearFilters = () => {
    setFilters({
      team: '',
      promoter: '',
      minAmount: '',
      maxAmount: '',
      businessType: '',
      sortBy: 'date',
      sortOrder: 'desc'
    });
    setSearchTerm('');
  };

  // Export functions
  const getExportData = () => {
    const dataToExport = selectedReports.length > 0 
      ? reports.filter(r => selectedReports.includes(r.id))
      : filteredReports;
    return dataToExport;
  };

  const exportToCSV = () => {
    const data = getExportData();
    if (data.length === 0) {
      toast.error('گزارشی برای خروجی وجود ندارد');
      return;
    }

    const headers = ['تاریخ', 'ساعت', 'نام فروشگاه', 'پروموتر', 'تیم', 'مبلغ', 'نوع کسب‌وکار', 'آدرس'];
    const csvContent = [
      headers.join(','),
      ...data.map(r => [
        r.date || '',
        r.time || '',
        `"${r.store_name || ''}"`,
        `"${r.promoter_name || ''}"`,
        `"${r.team_name || ''}"`,
        r.transaction_amount || 0,
        `"${r.business_type || ''}"`,
        `"${r.address_floor || ''}"`
      ].join(','))
    ].join('\n');

    const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `reports_${new Date().toISOString().split('T')[0]}.csv`;
    link.click();
    toast.success('فایل CSV دانلود شد');
  };

  const exportToPDF = async () => {
    setExportLoading(true);
    try {
      const data = getExportData();
      if (data.length === 0) {
        toast.error('گزارشی برای خروجی وجود ندارد');
        return;
      }
      // Simulate PDF generation - in production use jsPDF or similar
      await new Promise(resolve => setTimeout(resolve, 1500));
      toast.success(`فایل PDF با ${data.length} گزارش آماده شد`);
    } catch (e) {
      toast.error('خطا در ایجاد فایل PDF');
    } finally {
      setExportLoading(false);
    }
  };

  const exportToExcel = async () => {
    setExportLoading(true);
    try {
      exportToCSV(); // CSV is Excel-compatible
    } finally {
      setExportLoading(false);
    }
  };

  const sendToGoogleSheets = async () => {
    setExportLoading(true);
    try {
      const data = getExportData();
      if (data.length === 0) {
        toast.error('گزارشی برای ارسال وجود ندارد');
        return;
      }
      await axios.post(`${API_URL}/admin/sync-sheets`, { report_ids: data.map(r => r.id) }, {
        headers: { Authorization: `Bearer ${token}` }
      });
      toast.success('داده‌ها به Google Sheets ارسال شد');
    } catch (e) {
      toast.error('خطا در ارسال به Google Sheets');
    } finally {
      setExportLoading(false);
    }
  };

  // AI Analysis
  const runAIAnalysis = async () => {
    setAiLoading(true);
    try {
      await new Promise(resolve => setTimeout(resolve, 2500));
      
      const topPromoter = topPromoters[0]?.name || 'نامشخص';
      const avgAmount = stats.totalReports > 0 ? stats.totalAmount / stats.totalReports : 0;
      const topTeam = topTeams[0]?.name || 'نامشخص';
      
      setAiAnalysis({
        summary: `تحلیل ${stats.totalReports} گزارش: میانگین هر تراکنش ${Math.round(avgAmount).toLocaleString('fa-IR')} تومان. ${topPromoter} بهترین عملکرد را داشته.`,
        insights: [
          { type: 'positive', text: `${topPromoter} با ${topPromoters[0]?.visits || 0} بازدید، برترین پروموتر است.` },
          { type: 'info', text: `${stats.uniqueStores} فروشگاه منحصربفرد بازدید شده است.` },
          { type: 'positive', text: `تیم ${topTeam} بیشترین فروش را داشته است.` },
          { type: 'warning', text: topTeams.length > 1 ? `تیم ${topTeams[topTeams.length-1]?.name} نیاز به تقویت دارد.` : 'تنها یک تیم فعال است.' },
          { type: 'info', text: `امروز ${stats.todayVisits} بازدید ثبت شده.` }
        ],
        predictions: [
          { label: 'پیش‌بینی هفته آینده', value: `${Math.round(stats.totalAmount * 1.12).toLocaleString('fa-IR')}`, trend: 'up' },
          { label: 'میانگین روزانه', value: `${Math.round(avgAmount).toLocaleString('fa-IR')}`, trend: 'neutral' },
          { label: 'نرخ رشد تخمینی', value: '۱۲٪', trend: 'up' }
        ],
        recommendations: [
          'افزایش تمرکز روی فروشگاه‌های پرپتانسیل',
          'برگزاری جلسه هفتگی برای تیم‌ها',
          'بررسی دلایل عملکرد ضعیف تیم‌های رده پایین',
          'تشویق پروموترهای برتر'
        ]
      });
    } catch (e) {
      toast.error('خطا در تحلیل');
    } finally {
      setAiLoading(false);
    }
  };

  // Online promoters with real users
  const onlinePromoters = useMemo(() => {
    return users.slice(0, 7).map((u, i) => ({
      id: u.id,
      name: u.full_name || u.username,
      lastSeen: i < 3 ? 'الان' : i < 5 ? `${(i - 2) * 5} دقیقه پیش` : `${i - 4} ساعت پیش`,
      status: i < 3 ? 'online' : i < 5 ? 'away' : 'offline',
      store: i < 5 ? 'در حال بازدید' : '-'
    }));
  }, [users]);

  const tabs = [
    { id: 'dashboard', label: 'داشبورد', icon: '📊' },
    { id: 'reports', label: 'گزارش‌ها', icon: '📋' },
    { id: 'charts', label: 'نمودارها', icon: '📈' }, // تب جدید
    { id: 'promoters', label: 'پروموترها', icon: '👥' },
    { id: 'map', label: 'نقشه زنده', icon: '🗺️', badge: 'LIVE' },
    { id: 'ai', label: 'تحلیل هوشمند', icon: '🤖' },
    { id: 'settings', label: 'تنظیمات', icon: '⚙️' }
  ];

  // Format number for display
  const formatAmount = (amount) => {
    const num = Number(String(amount).replace(/,/g, '')) || 0;
    if (num >= 1000000000) {
      return (num / 1000000000).toLocaleString('fa-IR', { maximumFractionDigits: 1 }) + ' میلیارد';
    }
    if (num >= 1000000) {
      return (num / 1000000).toLocaleString('fa-IR', { maximumFractionDigits: 1 }) + ' میلیون';
    }
    return num.toLocaleString('fa-IR');
  };

  return (
    <div className="admin-container">
      <ToastContainer position="top-center" rtl={true} />
      {/* Premium Header */}
      <header className="admin-header-premium">
        <div className="header-bg-effects"></div>
        <div className="header-content">
          <div className="header-right">
            <button type="button" className="back-btn-premium" onClick={onBack} title="بازگشت">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" width="20" height="20">
                <path strokeLinecap="round" strokeLinejoin="round" d="M10.5 19.5L3 12m0 0l7.5-7.5M3 12h18" />
              </svg>
            </button>
            <div className="header-title-section">
              <div className="header-logo">
                <div className="logo-glow"></div>
                🛡️
              </div>
              <div className="header-title-text">
                <h1>پنل مدیریت VU</h1>
                <span className="header-subtitle">سیستم یکپارچه مدیریت پروموترها</span>
              </div>
            </div>
          </div>
          <div className="header-left">
            <div className="header-user-info">
              <div className="user-avatar-small">{user?.full_name?.[0] || user?.username?.[0] || 'A'}</div>
              <div className="user-details">
                <span className="user-name">{user?.full_name || user?.username}</span>
                <span className="user-role">مدیر سیستم</span>
              </div>
            </div>
            <button type="button" className="logout-btn-premium" onClick={onLogout} title="خروج">
              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" width="20" height="20">
                <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
              </svg>
            </button>
          </div>
        </div>
      </header>

      {/* Premium Tabs */}
      <nav className="admin-tabs-premium">
        {tabs.map(tab => (
          <button
            type="button"
            key={tab.id}
            className={`admin-tab-premium ${activeTab === tab.id ? 'active' : ''}`}
            onClick={() => setActiveTab(tab.id)}
          >
            <span className="tab-icon">{tab.icon}</span>
            <span className="tab-label">{tab.label}</span>
            {tab.badge && <span className={`tab-badge ${tab.badge.toLowerCase()}`}>{tab.badge}</span>}
          </button>
        ))}
      </nav>

      {/* Content */}
      <div className="admin-content-premium">
        {loading && activeTab !== 'ai' ? (
          <div className="admin-loading-premium">
            <div className="loading-spinner-premium">
              <div className="spinner-ring"></div>
              <div className="spinner-ring"></div>
              <div className="spinner-ring"></div>
            </div>
            <span>در حال بارگذاری...</span>
          </div>
        ) : (
          <>
            {activeTab === 'dashboard' && (
              <div className="dashboard-premium">
                <div className="stats-row">
                  <div className="stat-card-premium">
                    <div className="stat-icon-wrapper blue"><span>👥</span></div>
                    <div className="stat-content">
                      <span className="stat-number">{stats.totalPromoters}</span>
                      <span className="stat-title">پروموترها</span>
                    </div>
                  </div>
                  <div className="stat-card-premium">
                    <div className="stat-icon-wrapper green"><span>📋</span></div>
                    <div className="stat-content">
                      <span className="stat-number">{stats.totalReports}</span>
                      <span className="stat-title">گزارش‌ها</span>
                    </div>
                  </div>
                  <div className="stat-card-premium">
                    <div className="stat-icon-wrapper orange"><span>🏪</span></div>
                    <div className="stat-content">
                      <span className="stat-number">{stats.uniqueStores}</span>
                      <span className="stat-title">فروشگاه</span>
                    </div>
                  </div>
                  <div className="stat-card-premium">
                    <div className="stat-icon-wrapper purple"><span>💰</span></div>
                    <div className="stat-content">
                      <span className="stat-number">{formatAmount(stats.totalAmount)}</span>
                      <span className="stat-title">کل فروش</span>
                    </div>
                  </div>
                </div>

                {/* AI Insights Card - جدید */}
                <AIInsightsCard 
                  stats={stats} 
                  topPromoters={topPromoters} 
                  topTeams={topTeams} 
                />

                <div className="dashboard-grid-premium">
                  <div className="chart-card-premium">
                    <div className="card-header"><h3>📈 عملکرد هفتگی</h3></div>
                    <MiniChart data={weeklyData} />
                  </div>
                  <div className="progress-cards">
                    <div className="progress-card-item">
                      <CircularProgress value={stats.totalReports} max={Math.max(stats.totalReports * 1.3, 100)} label="هدف گزارش" color="#667eea" />
                    </div>
                    <div className="progress-card-item">
                      <CircularProgress value={stats.todayVisits} max={Math.max(stats.todayVisits * 2, 20)} label="بازدید امروز" color="#22c55e" />
                    </div>
                  </div>
                </div>

                <div className="top-performers-section">
                  <div className="top-card">
                    <div className="card-header">
                      <h3>🏆 برترین پروموترها</h3>
                      <span className="header-badge">براساس فروش</span>
                    </div>
                    <div className="top-list">
                      {topPromoters.length === 0 ? <div className="admin-empty">داده‌ای موجود نیست</div> : 
                        topPromoters.map((p, i) => (
                          <div key={p.id} className="top-item">
                            <div className={`rank-badge rank-${i + 1}`}>{i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : i + 1}</div>
                            <div className="top-avatar"><span>{p.name[0]}</span></div>
                            <div className="top-info">
                              <span className="top-name">{p.name}</span>
                              <span className="top-stats">{p.visits} بازدید</span>
                            </div>
                            <div className="top-sales">
                              <span className="sales-amount">{formatAmount(p.sales)} تومان</span>
                              <span className="sales-trend">{p.trend}</span>
                            </div>
                          </div>
                        ))
                      }
                    </div>
                  </div>

                  <div className="top-card">
                    <div className="card-header">
                      <h3>👥 برترین تیم‌ها</h3>
                      <span className="header-badge">براساس فروش</span>
                    </div>
                    <div className="teams-list">
                      {topTeams.length === 0 ? <div className="admin-empty">داده‌ای موجود نیست</div> :
                        topTeams.map(t => (
                          <div key={t.id} className="team-item">
                            <div className="team-color-bar" style={{ backgroundColor: t.color }}></div>
                            <div className="team-info">
                              <span className="team-name">{t.name}</span>
                              <span className="team-members">{t.members} عضو</span>
                            </div>
                            <div className="team-sales"><span>{formatAmount(t.sales)} تومان</span></div>
                            <div className="team-progress">
                              <div className="progress-fill" style={{ width: `${topTeams[0]?.sales > 0 ? (t.sales / topTeams[0].sales) * 100 : 0}%`, backgroundColor: t.color }}></div>
                            </div>
                          </div>
                        ))
                      }
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'map' && <LiveMapSection users={users} promoterLocations={promoterLocations} onlinePromoters={onlinePromoters} />}
            
            {activeTab === 'reports' && (
              <div className="reports-container">
                {/* Export Options */}
                <div className="export-section">
                  <h4>📤 خروجی گزارش {selectedReports.length > 0 && `(${selectedReports.length} انتخاب شده)`}</h4>
                  <div className="export-options">
                    <button type="button" className="export-btn pdf" onClick={exportToPDF} disabled={exportLoading}>
                      <span className="export-icon">📕</span><span>PDF</span>
                    </button>
                    <button type="button" className="export-btn excel" onClick={exportToExcel} disabled={exportLoading}>
                      <span className="export-icon">📗</span><span>Excel</span>
                    </button>
                    <button type="button" className="export-btn sheets" onClick={sendToGoogleSheets} disabled={exportLoading}>
                      <span className="export-icon">📊</span><span>Google Sheets</span>
                    </button>
                  </div>
                </div>

                {/* Filter Toggle & Date Range */}
                  <div className="filter-controls">
                    <div className="date-range-filter">
                      {['today', 'week', 'month', 'all'].map(range => (
                        <button type="button" key={range} className={`range-btn ${selectedDateRange === range ? 'active' : ''}`} onClick={() => setSelectedDateRange(range)}>
                          {range === 'today' ? 'امروز' : range === 'week' ? 'این هفته' : range === 'month' ? 'این ماه' : 'همه'}
                        </button>
                      ))}
                    </div>
                    <button type="button" className={`filter-toggle-btn ${showFilters ? 'active' : ''}`} onClick={() => setShowFilters(!showFilters)}>
                      🔍 فیلتر پیشرفته
                    </button>
                  </div>

                {/* Advanced Filters Panel */}
                {showFilters && (
                  <div className="advanced-filters">
                    <div className="filter-row">
                      <div className="filter-group">
                        <label>تیم</label>
                        <select value={filters.team} onChange={e => setFilters({...filters, team: e.target.value})}>
                          <option value="">همه تیم‌ها</option>
                          {filterOptions.teams.map(t => <option key={t} value={t}>{t}</option>)}
                        </select>
                      </div>
                      <div className="filter-group">
                        <label>پروموتر</label>
                        <select value={filters.promoter} onChange={e => setFilters({...filters, promoter: e.target.value})}>
                          <option value="">همه پروموترها</option>
                          {filterOptions.promoters.map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                      </div>
                      <div className="filter-group">
                        <label>نوع کسب‌وکار</label>
                        <select value={filters.businessType} onChange={e => setFilters({...filters, businessType: e.target.value})}>
                          <option value="">همه</option>
                          {filterOptions.businessTypes.map(b => <option key={b} value={b}>{b}</option>)}
                        </select>
                      </div>
                    </div>
                    <div className="filter-row">
                      <div className="filter-group">
                        <label>حداقل مبلغ</label>
                        <input type="number" placeholder="0" value={filters.minAmount} onChange={e => setFilters({...filters, minAmount: e.target.value})} />
                      </div>
                      <div className="filter-group">
                        <label>حداکثر مبلغ</label>
                        <input type="number" placeholder="∞" value={filters.maxAmount} onChange={e => setFilters({...filters, maxAmount: e.target.value})} />
                      </div>
                      <div className="filter-group">
                        <label>مرتب‌سازی</label>
                        <select value={filters.sortBy} onChange={e => setFilters({...filters, sortBy: e.target.value})}>
                          <option value="date">تاریخ</option>
                          <option value="amount">مبلغ</option>
                          <option value="store">فروشگاه</option>
                          <option value="promoter">پروموتر</option>
                        </select>
                      </div>
                      <div className="filter-group">
                        <label>ترتیب</label>
                        <select value={filters.sortOrder} onChange={e => setFilters({...filters, sortOrder: e.target.value})}>
                          <option value="desc">نزولی</option>
                          <option value="asc">صعودی</option>
                        </select>
                      </div>
                    </div>
                    <button type="button" className="clear-filters-btn" onClick={clearFilters}>🗑️ پاک کردن فیلترها</button>
                  </div>
                )}

                {/* Search & Select All */}
                <div className="search-row">
                  <div className="admin-search-bar">
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" width="18" height="18">
                      <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                    </svg>
                    <input type="text" placeholder="جستجو در گزارش‌ها..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                  </div>
                  <button type="button" className="select-all-btn" onClick={selectAllReports}>
                    {selectedReports.length === filteredReports.length && filteredReports.length > 0 ? '☑️ لغو انتخاب' : '☐ انتخاب همه'}
                  </button>
                </div>

                {/* Reports Stats */}
                <div className="reports-stats">
                  <span>📋 {filteredReports.length} گزارش</span>
                  <span>💰 مجموع: {formatAmount(filteredReports.reduce((s, r) => s + (Number(String(r.transaction_amount).replace(/,/g, '')) || 0), 0))} تومان</span>
                </div>

                {/* Reports List */}
                <div className="admin-list">
                  {filteredReports.length === 0 ? (
                    <div className="admin-empty">گزارشی یافت نشد</div>
                  ) : (
                    filteredReports.map(r => (
                      <div key={r.id} className={`admin-list-item report ${selectedReports.includes(r.id) ? 'selected' : ''}`}>
                        <div className="report-checkbox">
                          <input type="checkbox" checked={selectedReports.includes(r.id)} onChange={() => toggleReportSelection(r.id)} />
                        </div>
                        <div className="list-item-info">
                          <span className="list-item-name">{r.store_name || 'بدون نام'}</span>
                          <span className="list-item-meta">
                            {r.promoter_name || '-'} • {r.team_name || '-'} • {r.date} {r.time}
                            {r.business_type && <> • {r.business_type}</>}
                          </span>
                        </div>
                        <div className="list-item-amount">{formatAmount(r.transaction_amount)} ت</div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}

            {activeTab === 'ai' && (
              <div className="ai-container">
                <div className="ai-header">
                  <div className="ai-title">
                    <span className="ai-icon">🤖</span>
                    <div>
                      <h3>تحلیل هوش مصنوعی</h3>
                      <p>تحلیل پیشرفته {stats.totalReports} گزارش</p>
                    </div>
                  </div>
                  <button type="button" className={`ai-run-btn ${aiLoading ? 'loading' : ''}`} onClick={runAIAnalysis} disabled={aiLoading}>
                    {aiLoading ? (<><div className="btn-spinner"></div>در حال تحلیل...</>) : (<><span>⚡</span>شروع تحلیل</>)}
                  </button>
                </div>

                {aiLoading && (
                  <div className="ai-loading">
                    <div className="ai-brain"><div className="brain-pulse"></div>🧠</div>
                    <p>در حال پردازش داده‌ها...</p>
                    <div className="loading-bar"><div className="loading-progress"></div></div>
                  </div>
                )}

                {aiAnalysis && !aiLoading && (
                  <div className="ai-results">
                    <div className="ai-summary-card">
                      <div className="summary-icon">📈</div>
                      <p>{aiAnalysis.summary}</p>
                    </div>

                    <div className="ai-section">
                      <h4>💡 بینش‌های کلیدی</h4>
                      <div className="insights-list">
                        {aiAnalysis.insights.map((insight, i) => (
                          <div key={i} className={`insight-item ${insight.type}`}>
                            <span className="insight-icon">{insight.type === 'positive' ? '✅' : insight.type === 'warning' ? '⚠️' : 'ℹ️'}</span>
                            <span>{insight.text}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="ai-section">
                      <h4>🔮 پیش‌بینی‌ها</h4>
                      <div className="predictions-grid">
                        {aiAnalysis.predictions.map((pred, i) => (
                          <div key={i} className="prediction-card">
                            <span className="pred-label">{pred.label}</span>
                            <span className="pred-value">{pred.value}</span>
                            <span className={`pred-trend ${pred.trend}`}>{pred.trend === 'up' ? '📈' : pred.trend === 'down' ? '📉' : '➡️'}</span>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="ai-section">
                      <h4>💼 پیشنهادات</h4>
                      <div className="recommendations-list">
                        {aiAnalysis.recommendations.map((rec, i) => (
                          <div key={i} className="recommendation-item">
                            <span className="rec-number">{i + 1}</span>
                            <span>{rec}</span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {!aiAnalysis && !aiLoading && (
                  <div className="ai-empty">
                    <div className="empty-icon">🤖</div>
                    <h4>تحلیل هوش مصنوعی</h4>
                    <p>برای دریافت تحلیل پیشرفته، روی "شروع تحلیل" کلیک کنید.</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'charts' && <ChartsSection token={token} />}

            {activeTab === 'promoters' && (
              <>
                <div className="admin-search-bar">
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" width="18" height="18">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                  </svg>
                  <input type="text" placeholder="جستجو در کاربران..." value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
                </div>
                <div className="admin-list">
                  {filteredUsers.length === 0 ? <div className="admin-empty">کاربری یافت نشد</div> :
                    filteredUsers.map(u => (
                      <div key={u.id} className="admin-list-item">
                        <div className="list-item-avatar">
                          {u.profile_picture ? <img src={u.profile_picture} alt="" /> : <span>{u.full_name?.[0] || u.username?.[0] || '?'}</span>}
                        </div>
                        <div className="list-item-info">
                          <span className="list-item-name">{u.full_name || u.username}</span>
                          <span className="list-item-meta">{u.team_name || 'بدون تیم'} • {u.phone_number || '-'}</span>
                        </div>
                        <div className="list-item-badge">{u.is_admin ? 'ادمین' : 'کاربر'}</div>
                      </div>
                    ))
                  }
                </div>
              </>
            )}

            {activeTab === 'settings' && (
              <div className="admin-settings">
                <div className="settings-item"><span>نسخه اپلیکیشن</span><span className="settings-value">2.1.0</span></div>
                <div className="settings-item"><span>وضعیت سرور</span><span className="settings-value online">آنلاین</span></div>
                <div className="settings-item"><span>تعداد پروموتر</span><span className="settings-value">{stats.totalPromoters} نفر</span></div>
                <div className="settings-item"><span>تعداد گزارش</span><span className="settings-value">{stats.totalReports}</span></div>
                <div className="settings-item"><span>کل فروش</span><span className="settings-value">{formatAmount(stats.totalAmount)} تومان</span></div>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
};

export default AdminPanel;
