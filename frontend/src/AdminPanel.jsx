import React, { useEffect, useState, useRef } from "react";
import axios from "axios";
import { toast, ToastContainer } from "react-toastify";
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import L from 'leaflet';
import DatePicker, { DateObject } from "react-multi-date-picker";
import persian from "react-date-object/calendars/persian";
import persian_fa from "react-date-object/locales/persian_fa";

// API URL
const API_URL = "https://api.promoter.thevuteam.com";

// Fix Leaflet marker icons
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png',
});

// SVG Icons
const Icons = {
  Users: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 19.128a9.38 9.38 0 002.625.372 9.337 9.337 0 004.121-.952 4.125 4.125 0 00-7.533-2.493M15 19.128v-.003c0-1.113-.285-2.16-.786-3.07M15 19.128v.106A12.318 12.318 0 018.624 21c-2.331 0-4.512-.645-6.374-1.766l-.001-.109a6.375 6.375 0 0111.964-3.07M12 6.375a3.375 3.375 0 11-6.75 0 3.375 3.375 0 016.75 0zm8.25 2.25a2.625 2.625 0 11-5.25 0 2.625 2.625 0 015.25 0z" />
    </svg>
  ),
  Document: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m0 12.75h7.5m-7.5 3H12M10.5 2.25H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  Money: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 6v12m-3-2.818l.879.659c1.171.879 3.07.879 4.242 0 1.172-.879 1.172-2.303 0-3.182C13.536 12.219 12.768 12 12 12c-.725 0-1.45-.22-2.003-.659-1.106-.879-1.106-2.303 0-3.182s2.9-.879 4.006 0l.415.33M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Chart: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 13.125C3 12.504 3.504 12 4.125 12h2.25c.621 0 1.125.504 1.125 1.125v6.75C7.5 20.496 6.996 21 6.375 21h-2.25A1.125 1.125 0 013 19.875v-6.75zM9.75 8.625c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125v11.25c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V8.625zM16.5 4.125c0-.621.504-1.125 1.125-1.125h2.25C20.496 3 21 3.504 21 4.125v15.75c0 .621-.504 1.125-1.125 1.125h-2.25a1.125 1.125 0 01-1.125-1.125V4.125z" />
    </svg>
  ),
  Map: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
    </svg>
  ),
  Filter: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3c2.755 0 5.455.232 8.083.678.533.09.917.556.917 1.096v1.044a2.25 2.25 0 01-.659 1.591l-5.432 5.432a2.25 2.25 0 00-.659 1.591v2.927a2.25 2.25 0 01-1.244 2.013L9.75 21v-6.568a2.25 2.25 0 00-.659-1.591L3.659 7.409A2.25 2.25 0 013 5.818V4.774c0-.54.384-1.006.917-1.096A48.32 48.32 0 0112 3z" />
    </svg>
  ),
  Download: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  ),
  Trash: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
    </svg>
  ),
  Home: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.25 12l8.954-8.955c.44-.439 1.152-.439 1.591 0L21.75 12M4.5 9.75v10.125c0 .621.504 1.125 1.125 1.125H9.75v-4.875c0-.621.504-1.125 1.125-1.125h2.25c.621 0 1.125.504 1.125 1.125V21h4.125c.621 0 1.125-.504 1.125-1.125V9.75M8.25 21h8.25" />
    </svg>
  ),
  Logout: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M15.75 9V5.25A2.25 2.25 0 0013.5 3h-6a2.25 2.25 0 00-2.25 2.25v13.5A2.25 2.25 0 007.5 21h6a2.25 2.25 0 002.25-2.25V15m3 0l3-3m0 0l-3-3m3 3H9" />
    </svg>
  ),
  Sun: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 3v2.25m6.364.386l-1.591 1.591M21 12h-2.25m-.386 6.364l-1.591-1.591M12 18.75V21m-4.773-4.227l-1.591 1.591M5.25 12H3m4.227-4.773L5.636 5.636M15.75 12a3.75 3.75 0 11-7.5 0 3.75 3.75 0 017.5 0z" />
    </svg>
  ),
  Moon: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M21.752 15.002A9.718 9.718 0 0118 15.75c-5.385 0-9.75-4.365-9.75-9.75 0-1.33.266-2.597.748-3.752A9.753 9.753 0 003 11.25C3 16.635 7.365 21 12.75 21a9.753 9.753 0 009.002-5.998z" />
    </svg>
  ),
  Edit: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
    </svg>
  ),
  Eye: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M2.036 12.322a1.012 1.012 0 010-.639C3.423 7.51 7.36 4.5 12 4.5c4.638 0 8.573 3.007 9.963 7.178.07.207.07.431 0 .639C20.577 16.49 16.64 19.5 12 19.5c-4.638 0-8.573-3.007-9.963-7.178z" />
      <path strokeLinecap="round" strokeLinejoin="round" d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  ),
  Sheets: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3.375 19.5h17.25m-17.25 0a1.125 1.125 0 01-1.125-1.125M3.375 19.5h7.5c.621 0 1.125-.504 1.125-1.125m-9.75 0V5.625m0 12.75v-1.5c0-.621.504-1.125 1.125-1.125m18.375 2.625V5.625m0 12.75c0 .621-.504 1.125-1.125 1.125m1.125-1.125v-1.5c0-.621-.504-1.125-1.125-1.125m0 3.75h-7.5A1.125 1.125 0 0112 18.375m9.75-12.75c0-.621-.504-1.125-1.125-1.125H3.375c-.621 0-1.125.504-1.125 1.125m19.5 0v1.5c0 .621-.504 1.125-1.125 1.125M2.25 5.625v1.5c0 .621.504 1.125 1.125 1.125m0 0h17.25m-17.25 0h7.5c.621 0 1.125.504 1.125 1.125M3.375 8.25c-.621 0-1.125.504-1.125 1.125v1.5c0 .621.504 1.125 1.125 1.125m17.25-3.75h-7.5c-.621 0-1.125.504-1.125 1.125m8.625-1.125c.621 0 1.125.504 1.125 1.125v1.5c0 .621-.504 1.125-1.125 1.125" />
    </svg>
  ),
  Team: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M18 18.72a9.094 9.094 0 003.741-.479 3 3 0 00-4.682-2.72m.94 3.198l.001.031c0 .225-.012.447-.037.666A11.944 11.944 0 0112 21c-2.17 0-4.207-.576-5.963-1.584A6.062 6.062 0 016 18.719m12 0a5.971 5.971 0 00-.941-3.197m0 0A5.995 5.995 0 0012 12.75a5.995 5.995 0 00-5.058 2.772m0 0a3 3 0 00-4.681 2.72 8.986 8.986 0 003.74.477m.94-3.197a5.971 5.971 0 00-.94 3.197M15 6.75a3 3 0 11-6 0 3 3 0 016 0zm6 3a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0zm-13.5 0a2.25 2.25 0 11-4.5 0 2.25 2.25 0 014.5 0z" />
    </svg>
  ),
  Excel: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 16.5v2.25A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75V16.5M16.5 12L12 16.5m0 0L7.5 12m4.5 4.5V3" />
    </svg>
  ),
  Task: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  ),
  Bell: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M14.857 17.082a23.848 23.848 0 005.454-1.31A8.967 8.967 0 0118 9.75v-.7V9A6 6 0 006 9v.75a8.967 8.967 0 01-2.312 6.022c1.733.64 3.56 1.085 5.455 1.31m5.714 0a24.255 24.255 0 01-5.714 0m5.714 0a3 3 0 11-5.714 0" />
    </svg>
  ),
  Route: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 6.75V15m6-6v8.25m.503 3.498l4.875-2.437c.381-.19.622-.58.622-1.006V4.82c0-.836-.88-1.38-1.628-1.006l-3.869 1.934c-.317.159-.69.159-1.006 0L9.503 3.252a1.125 1.125 0 00-1.006 0L3.622 5.689C3.24 5.88 3 6.27 3 6.695V19.18c0 .836.88 1.38 1.628 1.006l3.869-1.934c.317-.159.69-.159 1.006 0l4.994 2.497c.317.158.69.158 1.006 0z" />
    </svg>
  ),
  Backup: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M20.25 6.375c0 2.278-3.694 4.125-8.25 4.125S3.75 8.653 3.75 6.375m16.5 0c0-2.278-3.694-4.125-8.25-4.125S3.75 4.097 3.75 6.375m16.5 0v11.25c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125V6.375m16.5 0v3.75m-16.5-3.75v3.75m16.5 0v3.75C20.25 16.153 16.556 18 12 18s-8.25-1.847-8.25-4.125v-3.75m16.5 0c0 2.278-3.694 4.125-8.25 4.125s-8.25-1.847-8.25-4.125" />
    </svg>
  ),
  Plus: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4.5v15m7.5-7.5h-15" />
    </svg>
  ),
  Calendar: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M6.75 3v2.25M17.25 3v2.25M3 18.75V7.5a2.25 2.25 0 012.25-2.25h13.5A2.25 2.25 0 0121 7.5v11.25m-18 0A2.25 2.25 0 005.25 21h13.5A2.25 2.25 0 0021 18.75m-18 0v-7.5A2.25 2.25 0 015.25 9h13.5A2.25 2.25 0 0121 11.25v7.5" />
    </svg>
  ),
  Pdf: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 14.25v-2.625a3.375 3.375 0 00-3.375-3.375h-1.5A1.125 1.125 0 0113.5 7.125v-1.5a3.375 3.375 0 00-3.375-3.375H8.25m2.25 0H5.625c-.621 0-1.125.504-1.125 1.125v17.25c0 .621.504 1.125 1.125 1.125h12.75c.621 0 1.125-.504 1.125-1.125V11.25a9 9 0 00-9-9z" />
    </svg>
  ),
  AI: () => (
    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
      <path strokeLinecap="round" strokeLinejoin="round" d="M9.813 15.904L9 18.75l-.813-2.846a4.5 4.5 0 00-3.09-3.09L2.25 12l2.846-.813a4.5 4.5 0 003.09-3.09L9 5.25l.813 2.846a4.5 4.5 0 003.09 3.09L15.75 12l-2.846.813a4.5 4.5 0 00-3.09 3.09zM18.259 8.715L18 9.75l-.259-1.035a3.375 3.375 0 00-2.455-2.456L14.25 6l1.036-.259a3.375 3.375 0 002.455-2.456L18 2.25l.259 1.035a3.375 3.375 0 002.456 2.456L21.75 6l-1.035.259a3.375 3.375 0 00-2.456 2.456zM16.894 20.567L16.5 21.75l-.394-1.183a2.25 2.25 0 00-1.423-1.423L13.5 18.75l1.183-.394a2.25 2.25 0 001.423-1.423l.394-1.183.394 1.183a2.25 2.25 0 001.423 1.423l1.183.394-1.183.394a2.25 2.25 0 00-1.423 1.423z" />
    </svg>
  ),
  Sparkles: () => (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="currentColor">
      <path fillRule="evenodd" d="M9 4.5a.75.75 0 01.721.544l.813 2.846a3.75 3.75 0 002.576 2.576l2.846.813a.75.75 0 010 1.442l-2.846.813a3.75 3.75 0 00-2.576 2.576l-.813 2.846a.75.75 0 01-1.442 0l-.813-2.846a3.75 3.75 0 00-2.576-2.576l-2.846-.813a.75.75 0 010-1.442l2.846-.813A3.75 3.75 0 007.466 7.89l.813-2.846A.75.75 0 019 4.5zM18 1.5a.48.48 0 01.458.339l.418 1.451a1.5 1.5 0 001.084 1.084l1.451.418a.48.48 0 010 .916l-1.451.418a1.5 1.5 0 00-1.084 1.084l-.418 1.451a.48.48 0 01-.916 0l-.418-1.451a1.5 1.5 0 00-1.084-1.084l-1.451-.418a.48.48 0 010-.916l1.451-.418a1.5 1.5 0 001.084-1.084l.418-1.451A.48.48 0 0118 1.5zM16.5 15a.48.48 0 01.458.339l.208.721a1.5 1.5 0 001.084 1.084l.721.208a.48.48 0 01.339.917l-.721.208a1.5 1.5 0 00-1.084 1.084l-.208.721a.48.48 0 01-.917 0l-.208-.721a1.5 1.5 0 00-1.084-1.084l-.721-.208a.48.48 0 010-.917l.721-.208a1.5 1.5 0 001.084-1.084l.208-.721A.48.48 0 0116.5 15z" clipRule="evenodd" />
    </svg>
  ),
};

// Loader Component
const Loader = () => (
  <div className="loader-overlay">
    <div className="spinner"></div>
    <p style={{ marginTop: '15px', color: 'var(--primary-color)', fontWeight: '500' }}>در حال بارگذاری...</p>
  </div>
);

// Map bounds for Iran
const MapBounds = () => {
  const map = useMap();
  useEffect(() => {
    // Expanded bounds to ensure visibility
    const southWest = new L.LatLng(20.0, 40.0);
    const northEast = new L.LatLng(45.0, 70.0);
    const bounds = new L.LatLngBounds(southWest, northEast);
    map.setMaxBounds(bounds);
    map.setMinZoom(4);
  }, [map]);
  return null;
};

// Custom Marker Icon
const createCustomIcon = (profileUrl, isOnline) => {
  const borderColor = isOnline ? '#10b981' : '#6b7280';
  return L.divIcon({
    className: 'custom-map-marker',
    html: `
      <div style="
        width: 40px;
        height: 40px;
        background: white;
        border: 2px solid ${borderColor};
        border-radius: 50%;
        overflow: hidden;
        position: relative;
        box-shadow: 0 3px 6px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
      ">
        ${profileUrl ? `<img src="${profileUrl}" style="width: 100%; height: 100%; object-fit: cover;" />` : 
        `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="${borderColor}" style="width: 24px; height: 24px;"><path fill-rule="evenodd" d="M7.5 6a4.5 4.5 0 119 0 4.5 4.5 0 01-9 0zM3.751 20.105a8.25 8.25 0 0116.498 0 .75.75 0 01-.437.695A18.683 18.683 0 0112 22.5c-2.786 0-5.433-.608-7.812-1.7a.75.75 0 01-.437-.695z" clip-rule="evenodd" /></svg>`}
      </div>
      <div style="
        width: 0; 
        height: 0; 
        border-left: 6px solid transparent;
        border-right: 6px solid transparent;
        border-top: 8px solid ${borderColor};
        position: absolute;
        bottom: -6px;
        left: 50%;
        transform: translateX(-50%);
      "></div>
    `,
    iconSize: [40, 48],
    iconAnchor: [20, 48],
    popupAnchor: [0, -48]
  });
};

// Stats Card Component
const StatCard = ({ icon: Icon, title, value, color, subValue }) => (
  <div className="stat-card" style={{ '--stat-color': color }}>
    <div className="stat-icon" style={{ background: `${color}15`, color: color }}>
      <Icon />
    </div>
    <div className="stat-info">
      <span className="stat-title">{title}</span>
      <span className="stat-value">{value}</span>
      {subValue && <span className="stat-sub">{subValue}</span>}
    </div>
  </div>
);

// Tab Button Component
const TabButton = ({ active, onClick, icon: Icon, label }) => (
  <button 
    className={`tab-btn ${active ? 'active' : ''}`} 
    onClick={onClick}
  >
    <Icon />
    <span>{label}</span>
  </button>
);

const AdminPanel = ({ token, user, onBack, onLogout }) => {
  const [promoters, setPromoters] = useState([]);
  const [reports, setReports] = useState([]);
  const [stats, setStats] = useState({ totalReports: 0, totalPromoters: 0, totalAmount: 0 });
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState('dashboard');
  const [theme, setTheme] = useState(localStorage.getItem('theme') || 'light');
  
  // Filters
  const [filters, setFilters] = useState({
    team: '',
    promoter: '',
    date: '',
    search: '',
    dateFrom: '',
    dateTo: ''
  });
  
  // Live Locations
  const [locations, setLocations] = useState([]);
  
  // Tasks
  const [tasks, setTasks] = useState([]);
  const [showTaskModal, setShowTaskModal] = useState(false);
  const [newTask, setNewTask] = useState({ title: '', description: '', promoter_id: null, team_name: null, priority: 'normal', due_date: '' });
  
  // Analytics
  const [analytics, setAnalytics] = useState(null);
  
  // AI Analysis
  const [aiAnalysis, setAiAnalysis] = useState(null);
  const [aiLoading, setAiLoading] = useState(false);
  const [aiQuery, setAiQuery] = useState('');
  const [aiHistory, setAiHistory] = useState([]);
  
  // Location History
  const [selectedPromoterHistory, setSelectedPromoterHistory] = useState(null);
  const [locationHistory, setLocationHistory] = useState([]);

  const toPersianDateValue = (value) => {
    if (!value) return null;
    try {
      return new DateObject({
        date: value,
        format: 'YYYY-MM-DD',
        calendar: persian,
        locale: persian_fa
      });
    } catch {
      return null;
    }
  };

  const formatPersianDate = (value) => {
    if (!value) return '-';
    const dateObj = toPersianDateValue(value);
    return dateObj ? dateObj.format('YYYY/MM/DD') : value;
  };

  const handleDateFilterChange = (key, dateValue) => {
    if (dateValue && typeof dateValue.toDate === 'function') {
      const iso = dateValue.toDate().toISOString().split('T')[0];
      setFilters(prev => ({ ...prev, [key]: iso }));
    } else {
      setFilters(prev => ({ ...prev, [key]: '' }));
    }
  };
  
  // Toggle Theme
  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  // Fetch Data
  useEffect(() => {
    fetchData();
    fetchLocations();
    fetchTasks();
    fetchAnalytics();
    const interval = setInterval(fetchLocations, 30000); // Auto refresh every 30s
    return () => clearInterval(interval);
  }, []);

  const fetchData = async () => {
    setLoading(true);
    try {
      const [promotersRes, reportsRes] = await Promise.all([
        axios.get(`${API_URL}/admin/promoters`, { headers: { Authorization: `Bearer ${token}` } }),
        axios.get(`${API_URL}/admin/reports`, { headers: { Authorization: `Bearer ${token}` } })
      ]);
      
      setPromoters(promotersRes.data);
      setReports(reportsRes.data);
      
      // Calculate stats
      const totalAmount = reportsRes.data.reduce((sum, r) => sum + (parseFloat(r.transaction_amount) || 0), 0);
      setStats({
        totalReports: reportsRes.data.length,
        totalPromoters: promotersRes.data.length,
        totalAmount: totalAmount
      });
    } catch (e) {
      toast.error("خطا در دریافت اطلاعات");
    } finally {
      setLoading(false);
    }
  };

  const fetchLocations = async () => {
    try {
      const res = await axios.get(`${API_URL}/admin/live-locations`, { headers: { Authorization: `Bearer ${token}` } });
      setLocations(res.data);
    } catch (e) {
      console.log('Error fetching locations');
    }
  };

  const fetchTasks = async () => {
    try {
      const res = await axios.get(`${API_URL}/admin/tasks`, { headers: { Authorization: `Bearer ${token}` } });
      setTasks(res.data);
    } catch (e) {
      console.log('Error fetching tasks');
    }
  };

  const fetchAnalytics = async () => {
    try {
      const res = await axios.get(`${API_URL}/admin/analytics`, { headers: { Authorization: `Bearer ${token}` } });
      setAnalytics(res.data);
    } catch (e) {
      console.log('Error fetching analytics');
    }
  };

  const fetchLocationHistory = async (promoterId, date) => {
    try {
      let url = `${API_URL}/admin/location-history/${promoterId}`;
      if (date) url += `?date=${date}`;
      const res = await axios.get(url, { headers: { Authorization: `Bearer ${token}` } });
      setLocationHistory(res.data);
    } catch (e) {
      console.log('Error fetching location history');
    }
  };

  const createTask = async () => {
    if (!newTask.title) {
      toast.error("عنوان وظیفه الزامی است");
      return;
    }
    try {
      await axios.post(`${API_URL}/admin/tasks`, newTask, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("وظیفه ایجاد شد");
      setShowTaskModal(false);
      setNewTask({ title: '', description: '', promoter_id: null, team_name: null, priority: 'normal', due_date: '' });
      fetchTasks();
    } catch (e) {
      toast.error("خطا در ایجاد وظیفه");
    }
  };

  const deleteTask = async (id) => {
    if (!confirm('آیا از حذف این وظیفه مطمئن هستید؟')) return;
    try {
      await axios.delete(`${API_URL}/admin/tasks/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("وظیفه حذف شد");
      fetchTasks();
    } catch (e) {
      toast.error("خطا در حذف وظیفه");
    }
  };

  const exportToExcel = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/admin/reports/export-excel?`;
      if (filters.team) url += `team=${encodeURIComponent(filters.team)}&`;
      if (filters.promoter) url += `promoter=${encodeURIComponent(filters.promoter)}&`;
      if (filters.dateFrom) url += `date_from=${filters.dateFrom}&`;
      if (filters.dateTo) url += `date_to=${filters.dateTo}&`;
      
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `reports_${new Date().toISOString().split('T')[0]}.xlsx`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
      toast.success("فایل اکسل دانلود شد");
    } catch (e) {
      toast.error("خطا در دانلود اکسل");
    } finally {
      setLoading(false);
    }
  };

  const exportToPdf = async () => {
    setLoading(true);
    try {
      let url = `${API_URL}/admin/reports/export-pdf?`;
      if (filters.team) url += `team=${encodeURIComponent(filters.team)}&`;
      if (filters.promoter) url += `promoter=${encodeURIComponent(filters.promoter)}&`;
      if (filters.dateFrom) url += `date_from=${filters.dateFrom}&`;
      if (filters.dateTo) url += `date_to=${filters.dateTo}&`;
      
      const response = await axios.get(url, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/pdf' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `reports_${new Date().toISOString().split('T')[0]}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
      toast.success("فایل PDF دانلود شد");
    } catch (e) {
      toast.error("خطا در دانلود PDF");
    } finally {
      setLoading(false);
    }
  };

  const downloadBackup = async () => {
    setLoading(true);
    try {
      const response = await axios.get(`${API_URL}/admin/backup`, {
        headers: { Authorization: `Bearer ${token}` },
        responseType: 'blob'
      });
      
      const blob = new Blob([response.data], { type: 'application/octet-stream' });
      const downloadUrl = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = downloadUrl;
      a.download = `backup_${new Date().toISOString().split('T')[0]}.db`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(downloadUrl);
      toast.success("بکاپ دانلود شد");
    } catch (e) {
      toast.error("خطا در دانلود بکاپ");
    } finally {
      setLoading(false);
    }
  };

  const exportToSheets = async () => {
    setLoading(true);
    try {
      await axios.post(`${API_URL}/admin/export-sheets`, {}, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("داده‌ها به گوگل شیت ارسال شد");
    } catch (e) {
      toast.error("خطا در ارسال به گوگل شیت");
    } finally {
      setLoading(false);
    }
  };

  const deleteReport = async (id) => {
    if (!confirm('آیا از حذف این گزارش مطمئن هستید؟')) return;
    try {
      await axios.delete(`${API_URL}/admin/reports/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("گزارش حذف شد");
      fetchData();
    } catch (e) {
      toast.error("خطا در حذف گزارش");
    }
  };

  const deletePromoter = async (id) => {
    if (!confirm('آیا از حذف این پروموتر مطمئن هستید؟')) return;
    try {
      await axios.delete(`${API_URL}/admin/promoters/${id}`, { headers: { Authorization: `Bearer ${token}` } });
      toast.success("پروموتر حذف شد");
      fetchData();
    } catch (e) {
      toast.error("خطا در حذف پروموتر");
    }
  };

  // Filtered Reports
  const filteredReports = reports.filter(r => {
    if (filters.team && r.team_name !== filters.team) return false;
    if (filters.promoter && r.promoter_name !== filters.promoter) return false;
    if (filters.date && r.date !== filters.date) return false;
    if (filters.dateFrom && r.date < filters.dateFrom) return false;
    if (filters.dateTo && r.date > filters.dateTo) return false;
    if (filters.search) {
      const searchLower = filters.search.toLowerCase();
      return (
        r.store_name?.toLowerCase().includes(searchLower) ||
        r.promoter_name?.toLowerCase().includes(searchLower) ||
        r.team_name?.toLowerCase().includes(searchLower)
      );
    }
    return true;
  });

  // Unique teams and promoters for filter
  const uniqueTeams = [...new Set(reports.map(r => r.team_name).filter(Boolean))];
  const uniquePromoters = [...new Set(reports.map(r => r.promoter_name).filter(Boolean))];

  // Format number with commas
  const formatNumber = (num) => {
    return new Intl.NumberFormat('fa-IR').format(num);
  };

  // Live location helpers
  const onlineLocations = locations.filter(loc => loc.is_online);
  const todayLocations = locations.filter(loc => loc.was_online_today);
  const offlineToday = todayLocations.filter(loc => !loc.is_online);
  const mapLocations = todayLocations.length > 0 ? todayLocations : locations;

  const formatTimeValue = (iso, options = { hour: '2-digit', minute: '2-digit' }) => {
    if (!iso) return 'نامشخص';
    try {
      return new Date(iso).toLocaleTimeString('fa-IR', options);
    } catch {
      return 'نامشخص';
    }
  };

  const formatDateTimeValue = (iso) => {
    if (!iso) return '---';
    try {
      return new Date(iso).toLocaleString('fa-IR', { hour: '2-digit', minute: '2-digit', day: '2-digit', month: '2-digit' });
    } catch {
      return '---';
    }
  };

  const renderLocationCard = (loc, idx, contextKey) => {
    const statusColor = loc.is_online ? '#10b981' : '#f97316';
    const statusLabel = loc.is_online ? 'آنلاین' : 'امروز آنلاین بود';
    const avatar = loc.profile_picture ? (
      <img src={loc.profile_picture} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
    ) : (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'var(--secondary-light)', color: 'var(--secondary-color)' }}>
        <Icons.Users />
      </div>
    );

    return (
      <div
        key={`${contextKey}-${loc.id || loc.username || idx}`}
        style={{ 
          display: 'flex', 
          alignItems: 'center', 
          gap: '10px',
          padding: '10px',
          background: 'var(--card-bg)',
          borderRadius: 'var(--radius)',
          border: '1px solid var(--input-border)',
          transition: 'var(--transition)'
        }}
      >
        <div style={{ position: 'relative' }}>
          <div style={{ width: '42px', height: '42px', borderRadius: '50%', overflow: 'hidden', border: `2px solid ${statusColor}` }}>
            {avatar}
          </div>
          <span style={{ position: 'absolute', bottom: 0, right: 0, width: '10px', height: '10px', background: statusColor, borderRadius: '50%', border: '2px solid var(--card-bg)' }}></span>
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 'bold', fontSize: '0.9rem', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{loc.full_name || loc.username}</div>
          <div style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{loc.team_name || 'تیم نامشخص'}</div>
          <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>آخرین فعالیت: {formatTimeValue(loc.last_seen || loc.timestamp)}</div>
        </div>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: '4px' }}>
          <span style={{ fontSize: '0.7rem', padding: '2px 8px', borderRadius: '999px', background: `${statusColor}22`, color: statusColor }}>
            {statusLabel}
          </span>
          <div style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{formatDateTimeValue(loc.last_seen || loc.timestamp)}</div>
        </div>
      </div>
    );
  };

  return (
    <div className="admin-container">
      <ToastContainer position="top-center" rtl={true} />
      {loading && <Loader />}
      
      {/* Header */}
      <header className="admin-header">
        <div className="header-right">
          <img src="/images/vuLogo.png" alt="Logo" className="app-logo" />
          <div className="header-title">
            <h1>پنل مدیریت</h1>
            <span className="subtitle">خوش آمدید، {user?.full_name || user?.username}</span>
          </div>
        </div>
        <div className="header-actions">
          <button onClick={onBack} className="icon-btn" title="صفحه اصلی">
            <Icons.Home />
          </button>
          <button onClick={toggleTheme} className="icon-btn" title={theme === 'light' ? "حالت شب" : "حالت روز"}>
            {theme === 'light' ? <Icons.Moon /> : <Icons.Sun />}
          </button>
          <button onClick={onLogout} className="logout-btn">
            <Icons.Logout />
            <span>خروج</span>
          </button>
        </div>
      </header>

      {/* Tabs */}
      <nav className="admin-tabs">
        <TabButton active={tab === 'dashboard'} onClick={() => setTab('dashboard')} icon={Icons.Chart} label="داشبورد" />
        <TabButton active={tab === 'reports'} onClick={() => setTab('reports')} icon={Icons.Document} label="گزارش‌ها" />
        <TabButton active={tab === 'promoters'} onClick={() => setTab('promoters')} icon={Icons.Users} label="پروموترها" />
        <TabButton active={tab === 'tasks'} onClick={() => setTab('tasks')} icon={Icons.Task} label="وظایف" />
        <TabButton active={tab === 'map'} onClick={() => setTab('map')} icon={Icons.Map} label="نقشه" />
        <TabButton active={tab === 'ai'} onClick={() => setTab('ai')} icon={Icons.AI} label="آنالیز AI" />
      </nav>

      {/* Content */}
      <main className="admin-content">
        
        {/* Dashboard Tab */}
        {tab === 'dashboard' && (
          <div className="dashboard-grid fade-in stagger-children">
            <StatCard 
              icon={Icons.Document} 
              title="کل گزارش‌ها" 
              value={formatNumber(stats.totalReports)} 
              color="#f5aa1b"
            />
            <StatCard 
              icon={Icons.Users} 
              title="تعداد پروموترها" 
              value={formatNumber(stats.totalPromoters)} 
              color="#3e3663"
            />
            <StatCard 
              icon={Icons.Money} 
              title="مجموع تراکنش‌ها" 
              value={formatNumber(stats.totalAmount)} 
              color="#10b981"
              subValue="تومان"
            />
            <StatCard 
              icon={Icons.Team} 
              title="آنلاین الان" 
              value={formatNumber(onlineLocations.length)} 
              color="#6366f1"
            />

            {/* Quick Actions */}
            <div className="card quick-actions pop-in" style={{ gridColumn: '1 / -1', animationDelay: '0.2s' }}>
              <div className="card-header">
                <h3>عملیات سریع</h3>
              </div>
              <div className="actions-grid stagger-children">
                <button onClick={exportToExcel} className="action-btn">
                  <Icons.Excel />
                  <span>دانلود اکسل</span>
                </button>
                <button onClick={exportToSheets} className="action-btn">
                  <Icons.Sheets />
                  <span>ارسال به گوگل شیت</span>
                </button>
                <button onClick={downloadBackup} className="action-btn">
                  <Icons.Backup />
                  <span>بکاپ دیتابیس</span>
                </button>
                <button onClick={() => setTab('tasks')} className="action-btn">
                  <Icons.Task />
                  <span>مدیریت وظایف</span>
                </button>
                <button onClick={() => setTab('map')} className="action-btn">
                  <Icons.Map />
                  <span>نقشه زنده</span>
                </button>
                <button onClick={fetchData} className="action-btn">
                  <Icons.Download />
                  <span>بروزرسانی داده‌ها</span>
                </button>
              </div>
            </div>

            {/* Analytics Charts */}
            {analytics && (
              <div className="card" style={{ gridColumn: '1 / -1' }}>
                <div className="card-header">
                  <h3>📊 آمار هفتگی</h3>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '20px', padding: '20px' }}>
                  {/* Daily Reports Chart */}
                  <div style={{ background: 'var(--input-bg)', borderRadius: 'var(--radius)', padding: '15px' }}>
                    <h4 style={{ marginBottom: '15px', color: 'var(--text-secondary)' }}>گزارش‌های ۷ روز اخیر</h4>
                    <div style={{ display: 'flex', alignItems: 'flex-end', gap: '8px', height: '150px' }}>
                      {analytics.daily_reports?.map((day, idx) => {
                        const maxCount = Math.max(...analytics.daily_reports.map(d => d.count)) || 1;
                        const height = (day.count / maxCount) * 100;
                        return (
                          <div key={idx} style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '5px' }}>
                            <span style={{ fontSize: '0.75rem', color: 'var(--primary-color)', fontWeight: 'bold' }}>{day.count}</span>
                            <div style={{ 
                              width: '100%', 
                              height: `${Math.max(height, 5)}%`, 
                              background: 'linear-gradient(180deg, var(--primary-color), var(--secondary-color))',
                              borderRadius: '4px 4px 0 0',
                              transition: 'height 0.3s'
                            }}></div>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-muted)' }}>{day.date.slice(5)}</span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                  
                  {/* Top Promoters */}
                  <div style={{ background: 'var(--input-bg)', borderRadius: 'var(--radius)', padding: '15px' }}>
                    <h4 style={{ marginBottom: '15px', color: 'var(--text-secondary)' }}>🏆 برترین پروموترها</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {analytics.top_promoters?.slice(0, 5).map((p, idx) => (
                        <div key={idx} style={{ 
                          display: 'flex', 
                          alignItems: 'center', 
                          justifyContent: 'space-between',
                          padding: '8px 12px',
                          background: 'var(--card-bg)',
                          borderRadius: 'var(--radius)',
                          borderRight: `3px solid ${idx === 0 ? '#f5aa1b' : idx === 1 ? '#c0c0c0' : idx === 2 ? '#cd7f32' : 'var(--primary-color)'}`
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                            <span style={{ 
                              width: '24px', 
                              height: '24px', 
                              borderRadius: '50%', 
                              background: idx === 0 ? '#f5aa1b' : idx === 1 ? '#c0c0c0' : idx === 2 ? '#cd7f32' : 'var(--secondary-color)',
                              color: 'white',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              fontSize: '0.75rem',
                              fontWeight: 'bold'
                            }}>{idx + 1}</span>
                            <span style={{ fontWeight: '500' }}>{p.name}</span>
                          </div>
                          <span className="badge">{p.count} گزارش</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  
                  {/* Teams Performance */}
                  <div style={{ background: 'var(--input-bg)', borderRadius: 'var(--radius)', padding: '15px' }}>
                    <h4 style={{ marginBottom: '15px', color: 'var(--text-secondary)' }}>👥 عملکرد تیم‌ها</h4>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {analytics.teams_data?.map((team, idx) => {
                        const maxCount = Math.max(...analytics.teams_data.map(t => t.count)) || 1;
                        const width = (team.count / maxCount) * 100;
                        return (
                          <div key={idx}>
                            <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: '4px' }}>
                              <span style={{ fontSize: '0.85rem' }}>{team.team}</span>
                              <span style={{ fontSize: '0.85rem', color: 'var(--text-muted)' }}>{team.count} گزارش</span>
                            </div>
                            <div style={{ height: '8px', background: 'var(--card-bg)', borderRadius: '4px', overflow: 'hidden' }}>
                              <div style={{ 
                                width: `${width}%`, 
                                height: '100%', 
                                background: `hsl(${idx * 50}, 70%, 50%)`,
                                transition: 'width 0.3s'
                              }}></div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Recent Reports */}
            <div className="card" style={{ gridColumn: '1 / -1' }}>
              <div className="card-header">
                <h3>آخرین گزارش‌ها</h3>
              </div>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>تاریخ</th>
                      <th>تیم</th>
                      <th>پروموتر</th>
                      <th>فروشگاه</th>
                      <th>مبلغ</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reports.slice(0, 5).map(report => (
                      <tr key={report.id}>
                        <td>{formatPersianDate(report.date)}</td>
                        <td><span className="badge">{report.team_name}</span></td>
                        <td>{report.promoter_name}</td>
                        <td>{report.store_name}</td>
                        <td className="amount">{formatNumber(report.transaction_amount)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Reports Tab */}
        {tab === 'reports' && (
          <div className="fade-in">
            {/* Filters */}
            <div className="card filters-card">
              <div className="card-header">
                <h3><Icons.Filter /> فیلترها</h3>
              </div>
              <div className="filters-grid">
                <input 
                  className="input-field" 
                  placeholder="جستجو..." 
                  value={filters.search}
                  onChange={e => setFilters({...filters, search: e.target.value})}
                />
                <select 
                  className="input-field" 
                  value={filters.team}
                  onChange={e => setFilters({...filters, team: e.target.value})}
                >
                  <option value="">همه تیم‌ها</option>
                  {uniqueTeams.map(t => <option key={t} value={t}>{t}</option>)}
                </select>
                <select 
                  className="input-field" 
                  value={filters.promoter}
                  onChange={e => setFilters({...filters, promoter: e.target.value})}
                >
                  <option value="">همه پروموترها</option>
                  {uniquePromoters.map(p => <option key={p} value={p}>{p}</option>)}
                </select>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>از:</label>
                  <DatePicker
                    calendar={persian}
                    locale={persian_fa}
                    calendarPosition="bottom-right"
                    value={toPersianDateValue(filters.dateFrom)}
                    onChange={(date) => handleDateFilterChange('dateFrom', date)}
                    inputClass="input-field"
                    containerClassName="date-picker-container"
                    placeholder="انتخاب تاریخ"
                  />
                </div>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <label style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>تا:</label>
                  <DatePicker
                    calendar={persian}
                    locale={persian_fa}
                    calendarPosition="bottom-right"
                    value={toPersianDateValue(filters.dateTo)}
                    onChange={(date) => handleDateFilterChange('dateTo', date)}
                    inputClass="input-field"
                    containerClassName="date-picker-container"
                    placeholder="انتخاب تاریخ"
                  />
                </div>
                <button 
                  className="btn btn-secondary" 
                  onClick={() => setFilters({ team: '', promoter: '', date: '', search: '', dateFrom: '', dateTo: '' })}
                >
                  پاک کردن فیلترها
                </button>
              </div>
            </div>

            {/* Reports Table */}
            <div className="card">
              <div className="card-header" style={{ justifyContent: 'space-between', display: 'flex', flexWrap: 'wrap', gap: '10px' }}>
                <h3>گزارش‌ها ({filteredReports.length})</h3>
                <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                  <button onClick={exportToExcel} className="btn btn-success btn-sm">
                    <Icons.Excel /> اکسل
                  </button>
                  <button onClick={exportToPdf} className="btn btn-danger btn-sm">
                    <Icons.Pdf /> PDF
                  </button>
                  <button onClick={exportToSheets} className="btn btn-primary btn-sm">
                    <Icons.Sheets /> گوگل شیت
                  </button>
                </div>
              </div>
              <div className="table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>#</th>
                      <th>تاریخ</th>
                      <th>ساعت</th>
                      <th>تیم</th>
                      <th>پروموتر</th>
                      <th>فروشگاه</th>
                      <th>نوع کسب‌وکار</th>
                      <th>مبلغ</th>
                      <th>عملیات</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredReports.map((report, idx) => (
                      <tr key={report.id}>
                        <td>{idx + 1}</td>
                        <td>{formatPersianDate(report.date)}</td>
                        <td>{report.time}</td>
                        <td><span className="badge">{report.team_name}</span></td>
                        <td>{report.promoter_name}</td>
                        <td>{report.store_name}</td>
                        <td>{report.business_type}</td>
                        <td className="amount">{formatNumber(report.transaction_amount)}</td>
                        <td>
                          <div className="action-buttons">
                            {report.location && (
                              <a href={report.location} target="_blank" className="icon-btn small" title="نقشه">
                                <Icons.Map />
                              </a>
                            )}
                            <button onClick={() => deleteReport(report.id)} className="icon-btn small danger" title="حذف">
                              <Icons.Trash />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* Promoters Tab */}
        {tab === 'promoters' && (
          <div className="card fade-in">
            <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>لیست پروموترها ({promoters.length})</h3>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
                <span style={{ 
                  display: 'flex', 
                  alignItems: 'center', 
                  gap: '6px',
                  padding: '6px 12px',
                  background: '#10b98115',
                  borderRadius: '20px',
                  fontSize: '0.85rem',
                  color: '#10b981',
                  fontWeight: '600'
                }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981', animation: 'pulse 1.5s infinite' }}></span>
                  {onlineLocations.length} آنلاین
                </span>
              </div>
            </div>
            <div className="table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>#</th>
                    <th>پروفایل</th>
                    <th>نام کاربری</th>
                    <th>نام کامل</th>
                    <th>تیم</th>
                    <th>وضعیت</th>
                    <th>شماره تماس</th>
                    <th>عملیات</th>
                  </tr>
                </thead>
                <tbody>
                  {promoters.map((p, idx) => {
                    const locData = locations.find(loc => loc.id === p.id);
                    const isOnline = locData?.is_online || false;
                    const wasOnlineToday = locData?.was_online_today || false;
                    const lastSeenTime = locData?.last_seen ? formatTimeValue(locData.last_seen) : null;
                    
                    let statusColor = '#9ca3af';
                    let statusText = 'آفلاین';
                    let statusBg = '#9ca3af15';
                    
                    if (isOnline) {
                      statusColor = '#10b981';
                      statusText = 'آنلاین';
                      statusBg = '#10b98115';
                    } else if (wasOnlineToday) {
                      statusColor = '#f97316';
                      statusText = 'امروز فعال';
                      statusBg = '#f9731615';
                    }
                    
                    return (
                      <tr key={p.id}>
                        <td>{idx + 1}</td>
                        <td>
                          <div className="profile-cell" style={{ position: 'relative' }}>
                            {p.profile_picture ? (
                              <img src={p.profile_picture} alt={p.full_name} style={{ border: `2px solid ${statusColor}` }} />
                            ) : (
                              <div className="avatar-placeholder" style={{ border: `2px solid ${statusColor}` }}>
                                <Icons.Users />
                              </div>
                            )}
                            {isOnline && (
                              <span style={{
                                position: 'absolute',
                                bottom: '0',
                                right: '0',
                                width: '12px',
                                height: '12px',
                                background: '#10b981',
                                borderRadius: '50%',
                                border: '2px solid var(--card-bg)',
                                animation: 'pulse 1.5s infinite'
                              }}></span>
                            )}
                          </div>
                        </td>
                        <td>{p.username}</td>
                        <td>{p.full_name || '-'}</td>
                        <td><span className="badge">{p.team_name || '-'}</span></td>
                        <td>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '4px' }}>
                            <span style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              padding: '4px 10px',
                              borderRadius: '20px',
                              background: statusBg,
                              color: statusColor,
                              fontSize: '0.8rem',
                              fontWeight: '600'
                            }}>
                              <span style={{
                                width: '7px',
                                height: '7px',
                                borderRadius: '50%',
                                background: statusColor,
                                animation: isOnline ? 'pulse 1.5s infinite' : 'none'
                              }}></span>
                              {statusText}
                            </span>
                            {lastSeenTime && !isOnline && (
                              <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>
                                آخرین: {lastSeenTime}
                              </span>
                            )}
                          </div>
                        </td>
                        <td dir="ltr">{p.phone_number || '-'}</td>
                        <td>
                          <div className="action-buttons">
                            {locData?.location && (
                              <a href={locData.location} target="_blank" className="icon-btn small" title="موقعیت" rel="noreferrer">
                                <Icons.Map />
                              </a>
                            )}
                            <button onClick={() => deletePromoter(p.id)} className="icon-btn small danger" title="حذف">
                              <Icons.Trash />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Tasks Tab */}
        {tab === 'tasks' && (
          <div className="fade-in">
            <div className="card">
              <div className="card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <h3><Icons.Task /> مدیریت وظایف</h3>
                <button className="btn btn-primary" onClick={() => setShowTaskModal(true)}>
                  <Icons.Plus /> ایجاد وظیفه جدید
                </button>
              </div>
              
              {tasks.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '80px 40px', color: 'var(--text-muted)' }}>
                  <div style={{ 
                    width: '120px', 
                    height: '120px', 
                    margin: '0 auto 20px',
                    background: 'var(--primary-light)',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}>
                    <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1} stroke="var(--primary-color)" style={{ width: '60px', height: '60px' }}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                  </div>
                  <h3 style={{ fontSize: '1.3rem', marginBottom: '10px', color: 'var(--text-color)' }}>هنوز وظیفه‌ای تعریف نشده</h3>
                  <p style={{ fontSize: '0.95rem', marginBottom: '20px' }}>برای تخصیص وظیفه به پروموترها، دکمه "ایجاد وظیفه جدید" را کلیک کنید</p>
                  <button className="btn btn-primary" onClick={() => setShowTaskModal(true)}>
                    <Icons.Plus /> ایجاد اولین وظیفه
                  </button>
                </div>
              ) : (
                <div className="table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>عنوان</th>
                        <th>اولویت</th>
                        <th>وضعیت</th>
                        <th>مسئول</th>
                        <th>تیم</th>
                        <th>ددلاین</th>
                        <th>عملیات</th>
                      </tr>
                    </thead>
                    <tbody>
                      {tasks.map(task => {
                        const priorityColors = {
                          low: '#6b7280',
                          normal: '#3b82f6',
                          high: '#f97316',
                          urgent: '#ef4444'
                        };
                        const priorityLabels = {
                          low: 'پایین',
                          normal: 'معمولی',
                          high: 'بالا',
                          urgent: 'فوری'
                        };
                        const statusColors = {
                          pending: '#f97316',
                          in_progress: '#3b82f6',
                          completed: '#10b981'
                        };
                        const statusLabels = {
                          pending: 'در انتظار',
                          in_progress: 'در حال انجام',
                          completed: 'تکمیل شده'
                        };
                        
                        return (
                          <tr key={task.id}>
                            <td>
                              <div>
                                <strong>{task.title}</strong>
                                {task.description && (
                                  <div style={{ fontSize: '0.8rem', color: 'var(--text-muted)', marginTop: '4px' }}>
                                    {task.description.slice(0, 50)}...
                                  </div>
                                )}
                              </div>
                            </td>
                            <td>
                              <span style={{
                                padding: '4px 10px',
                                borderRadius: '12px',
                                fontSize: '0.8rem',
                                background: `${priorityColors[task.priority]}20`,
                                color: priorityColors[task.priority]
                              }}>
                                {priorityLabels[task.priority] || task.priority}
                              </span>
                            </td>
                            <td>
                              <span style={{
                                padding: '4px 10px',
                                borderRadius: '12px',
                                fontSize: '0.8rem',
                                background: `${statusColors[task.status]}20`,
                                color: statusColors[task.status]
                              }}>
                                {statusLabels[task.status] || task.status}
                              </span>
                            </td>
                            <td>{task.assignee?.full_name || task.assignee?.username || 'همه'}</td>
                            <td><span className="badge">{task.team_name || 'همه تیم‌ها'}</span></td>
                            <td>{task.due_date ? new Date(task.due_date).toLocaleDateString('fa-IR') : '-'}</td>
                            <td>
                              <button onClick={() => deleteTask(task.id)} className="icon-btn small danger" title="حذف">
                                <Icons.Trash />
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            {/* Task Modal */}
            {showTaskModal && (
              <div className="modal-overlay" onClick={() => setShowTaskModal(false)}>
                <div className="modal-content" onClick={e => e.stopPropagation()} style={{ maxWidth: '500px' }}>
                  <h3 style={{ marginBottom: '20px' }}>ایجاد وظیفه جدید</h3>
                  
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                    <input
                      className="input-field"
                      placeholder="عنوان وظیفه *"
                      value={newTask.title}
                      onChange={e => setNewTask({...newTask, title: e.target.value})}
                    />
                    
                    <textarea
                      className="input-field"
                      placeholder="توضیحات"
                      rows={3}
                      value={newTask.description}
                      onChange={e => setNewTask({...newTask, description: e.target.value})}
                    />
                    
                    <select
                      className="input-field"
                      value={newTask.promoter_id || ''}
                      onChange={e => setNewTask({...newTask, promoter_id: e.target.value ? parseInt(e.target.value) : null})}
                    >
                      <option value="">همه پروموترها</option>
                      {promoters.filter(p => !p.is_admin).map(p => (
                        <option key={p.id} value={p.id}>{p.full_name || p.username}</option>
                      ))}
                    </select>
                    
                    <select
                      className="input-field"
                      value={newTask.team_name || ''}
                      onChange={e => setNewTask({...newTask, team_name: e.target.value || null})}
                    >
                      <option value="">همه تیم‌ها</option>
                      {uniqueTeams.map(t => (
                        <option key={t} value={t}>{t}</option>
                      ))}
                    </select>
                    
                    <select
                      className="input-field"
                      value={newTask.priority}
                      onChange={e => setNewTask({...newTask, priority: e.target.value})}
                    >
                      <option value="low">پایین</option>
                      <option value="normal">معمولی</option>
                      <option value="high">بالا</option>
                      <option value="urgent">فوری</option>
                    </select>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <label>ددلاین:</label>
                      <input
                        className="input-field"
                        type="datetime-local"
                        value={newTask.due_date}
                        onChange={e => setNewTask({...newTask, due_date: e.target.value})}
                      />
                    </div>
                    
                    <div style={{ display: 'flex', gap: '10px', marginTop: '10px' }}>
                      <button className="btn btn-primary" onClick={createTask} style={{ flex: 1 }}>
                        ایجاد
                      </button>
                      <button className="btn btn-secondary" onClick={() => setShowTaskModal(false)} style={{ flex: 1 }}>
                        انصراف
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Map Tab */}
        {tab === 'map' && (
          <div className="card fade-in">
            <div className="card-header">
              <h3><Icons.Map /> موقعیت‌های زنده پروموترها</h3>
              <span className="subtitle">هر ۳۰ ثانیه بروزرسانی می‌شود</span>
            </div>
            
            <div className="map-layout" style={{ display: 'grid', gridTemplateColumns: '1fr 300px', gap: '20px' }}>
              <div className="map-container" style={{ height: '600px', borderRadius: 'var(--radius)', overflow: 'hidden', border: '3px solid var(--primary-color)' }}>
                <MapContainer 
                  center={[35.7, 51.4]} 
                  zoom={6} 
                  style={{ height: '100%', width: '100%' }}
                >
                  <MapBounds />
                  <TileLayer
                    attribution='&copy; OpenStreetMap'
                    url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
                  />
                  {mapLocations.map((loc, idx) => {
                    try {
                      // Use latitude/longitude directly if available, otherwise parse location URL
                      let lat, lng;
                      if (loc.latitude && loc.longitude) {
                        lat = loc.latitude;
                        lng = loc.longitude;
                      } else if (loc.location) {
                        const url = new URL(loc.location);
                        const params = new URLSearchParams(url.search);
                        const q = params.get('q');
                        if (q) {
                          [lat, lng] = q.split(',').map(Number);
                        }
                      }

                      if (lat && lng && !isNaN(lat) && !isNaN(lng)) {
                        const statusColor = loc.is_online ? '#10b981' : '#f97316';
                        const statusText = loc.is_online ? 'آنلاین' : 'آفلاین';
                        return (
                          <Marker 
                            key={loc.id || loc.username || idx} 
                            position={[lat, lng]}
                            icon={createCustomIcon(loc.profile_picture, loc.is_online)}
                          >
                            <Popup>
                              <div style={{ 
                                textAlign: 'center', 
                                direction: 'rtl',
                                minWidth: '200px',
                                padding: '8px'
                              }}>
                                {/* Profile Picture */}
                                <div style={{
                                  width: '70px',
                                  height: '70px',
                                  margin: '0 auto 12px auto',
                                  borderRadius: '50%',
                                  overflow: 'hidden',
                                  border: `3px solid ${statusColor}`,
                                  boxShadow: `0 0 12px ${statusColor}40`
                                }}>
                                  {loc.profile_picture ? (
                                    <img src={loc.profile_picture} style={{ width: '100%', height: '100%', objectFit: 'cover' }} alt="" />
                                  ) : (
                                    <div style={{ 
                                      width: '100%', 
                                      height: '100%', 
                                      display: 'flex', 
                                      alignItems: 'center', 
                                      justifyContent: 'center',
                                      background: 'linear-gradient(135deg, #3e3663 0%, #5a4f8a 100%)',
                                      color: 'white',
                                      fontSize: '1.8rem',
                                      fontWeight: 'bold'
                                    }}>
                                      {(loc.full_name || loc.username || '?').charAt(0).toUpperCase()}
                                    </div>
                                  )}
                                </div>
                                
                                {/* Name */}
                                <div style={{ 
                                  fontSize: '1.1rem', 
                                  fontWeight: 'bold',
                                  color: '#1f2937',
                                  marginBottom: '6px'
                                }}>
                                  {loc.full_name || loc.username}
                                </div>
                                
                                {/* Status Badge */}
                                <div style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '6px',
                                  padding: '4px 12px',
                                  borderRadius: '20px',
                                  background: `${statusColor}15`,
                                  color: statusColor,
                                  fontSize: '0.85rem',
                                  fontWeight: '600',
                                  marginBottom: '10px'
                                }}>
                                  <span style={{
                                    width: '8px',
                                    height: '8px',
                                    borderRadius: '50%',
                                    background: statusColor,
                                    animation: loc.is_online ? 'pulse 1.5s infinite' : 'none'
                                  }}></span>
                                  {statusText}
                                </div>
                                
                                {/* Info Grid */}
                                <div style={{
                                  background: '#f8fafc',
                                  borderRadius: '10px',
                                  padding: '10px',
                                  marginTop: '8px'
                                }}>
                                  {loc.team_name && (
                                    <div style={{ 
                                      display: 'flex', 
                                      justifyContent: 'space-between',
                                      alignItems: 'center',
                                      padding: '6px 0',
                                      borderBottom: '1px solid #e5e7eb'
                                    }}>
                                      <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>تیم</span>
                                      <span style={{ 
                                        fontWeight: '600', 
                                        color: '#3e3663',
                                        background: '#ede9fe',
                                        padding: '2px 10px',
                                        borderRadius: '12px',
                                        fontSize: '0.8rem'
                                      }}>{loc.team_name}</span>
                                    </div>
                                  )}
                                  
                                  <div style={{ 
                                    display: 'flex', 
                                    justifyContent: 'space-between',
                                    alignItems: 'center',
                                    padding: '6px 0'
                                  }}>
                                    <span style={{ color: '#6b7280', fontSize: '0.85rem' }}>آخرین فعالیت</span>
                                    <span style={{ fontWeight: '500', color: '#374151', fontSize: '0.85rem' }}>
                                      {formatTimeValue(loc.last_seen || loc.timestamp)}
                                    </span>
                                  </div>
                                </div>
                                
                                {/* Google Maps Link */}
                                {loc.location && (
                                  <a 
                                    href={loc.location} 
                                    target="_blank" 
                                    rel="noopener noreferrer"
                                    style={{
                                      display: 'inline-flex',
                                      alignItems: 'center',
                                      gap: '6px',
                                      marginTop: '12px',
                                      padding: '8px 16px',
                                      background: 'linear-gradient(135deg, #3e3663 0%, #5a4f8a 100%)',
                                      color: 'white',
                                      borderRadius: '8px',
                                      textDecoration: 'none',
                                      fontSize: '0.85rem',
                                      fontWeight: '500',
                                      transition: 'transform 0.2s, box-shadow 0.2s'
                                    }}
                                  >
                                    📍 مشاهده در نقشه
                                  </a>
                                )}
                              </div>
                            </Popup>
                          </Marker>
                        );
                      }
                    } catch (e) {}
                    return null;
                  })}
                </MapContainer>
              </div>
              
              <div className="online-list" style={{ 
                background: 'var(--bg-color)', 
                borderRadius: 'var(--radius)', 
                padding: '15px',
                overflowY: 'auto',
                maxHeight: '600px',
                border: '1px solid var(--input-border)'
              }}>
                <div style={{ marginBottom: '20px' }}>
                  <h4 style={{ marginBottom: '10px', borderBottom: '1px solid var(--input-border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>آنلاین هم‌اکنون</span>
                    <span className="badge badge-gold">{onlineLocations.length}</span>
                  </h4>
                  {onlineLocations.length === 0 ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)', minHeight: '120px' }}>
                      <Icons.Users />
                      <p style={{ marginTop: '10px' }}>در حال حاضر کسی آنلاین نیست</p>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {onlineLocations.map((loc, idx) => renderLocationCard(loc, idx, 'online'))}
                    </div>
                  )}
                </div>

                <div>
                  <h4 style={{ marginBottom: '10px', borderBottom: '1px solid var(--input-border)', paddingBottom: '10px', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <span>امروز آنلاین بودند</span>
                    <span className="badge">{offlineToday.length}</span>
                  </h4>
                  {offlineToday.length === 0 ? (
                    <div style={{ textAlign: 'center', color: 'var(--text-muted)', minHeight: '100px', display: 'flex', flexDirection: 'column', justifyContent: 'center', gap: '6px' }}>
                      <small>هنوز کسی بعد از خروج ثبت نشده است</small>
                      <small>به محض خروج پروموترها اینجا نشان داده می‌شود</small>
                    </div>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                      {offlineToday.map((loc, idx) => renderLocationCard(loc, idx, 'today'))}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

        {/* AI Analysis Tab */}
        {tab === 'ai' && (
          <div className="fade-in">
            {/* AI Header Card */}
            <div className="card" style={{ background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)', color: 'white', marginBottom: '20px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '15px', padding: '15px 20px' }}>
                <div style={{ 
                  width: '45px', 
                  height: '45px', 
                  borderRadius: '12px', 
                  background: 'rgba(255,255,255,0.2)', 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center'
                }}>
                  <span style={{ fontSize: '1.5rem' }}>✨</span>
                </div>
                <div>
                  <h2 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 'bold' }}>آنالیز هوش مصنوعی</h2>
                  <p style={{ margin: '3px 0 0 0', opacity: 0.85, fontSize: '0.85rem' }}>تحلیل هوشمند عملکرد، گزارش‌ها و پیش‌بینی روندها</p>
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '20px' }}>
              {/* Main Analysis Section */}
              <div className="card">
                <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span style={{ fontSize: '1.1rem' }}>🤖</span>
                  <h3>پرسش از AI</h3>
                </div>
                <div style={{ padding: '20px' }}>
                  <div style={{ marginBottom: '15px' }}>
                    <textarea
                      className="input-field"
                      placeholder="سوال خود را بپرسید... مثلا: عملکرد تیم‌ها در هفته گذشته چگونه بود؟"
                      value={aiQuery}
                      onChange={e => setAiQuery(e.target.value)}
                      style={{ 
                        width: '100%',
                        minHeight: '120px', 
                        resize: 'vertical',
                        fontFamily: 'inherit'
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'center' }}>
                    <button 
                      className="btn-primary"
                      onClick={async () => {
                      if (!aiQuery.trim()) {
                        toast.error("لطفاً سوال خود را وارد کنید");
                        return;
                      }
                      setAiLoading(true);
                      try {
                        // Call AI API endpoint
                        const response = await axios.post(`${API_URL}/admin/ai-analyze`, {
                          query: aiQuery,
                          include_reports: true,
                          include_promoters: true,
                          include_teams: true
                        }, {
                          headers: { Authorization: `Bearer ${token}` }
                        });
                        
                        const aiResult = {
                          query: response.data.query,
                          response: response.data.response,
                          context: response.data.context,
                          timestamp: response.data.timestamp
                        };
                        setAiAnalysis(aiResult);
                        setAiHistory(prev => [aiResult, ...prev].slice(0, 10));
                        setAiQuery('');
                        toast.success("تحلیل انجام شد");
                      } catch (e) {
                        console.error('AI Analysis error:', e);
                        // Fallback to mock response if API fails
                        const mockResponse = {
                          query: aiQuery,
                          response: "⚠️ خطا در اتصال به سرویس AI\n\n" +
                            "داده‌های موجود:\n" +
                            `📊 تعداد کل گزارش‌ها: ${stats.totalReports}\n` +
                            `👥 تعداد پروموترها: ${stats.totalPromoters}\n` +
                            `💰 مجموع تراکنش‌ها: ${formatNumber(stats.totalAmount)} تومان\n` +
                            `🟢 پروموترهای آنلاین: ${onlineLocations.length}\n\n` +
                            "لطفاً اتصال اینترنت و سرور را بررسی کنید.",
                          timestamp: new Date().toISOString()
                        };
                        setAiAnalysis(mockResponse);
                        setAiHistory(prev => [mockResponse, ...prev].slice(0, 10));
                        toast.error("خطا در تحلیل - از داده‌های محلی استفاده شد");
                      } finally {
                        setAiLoading(false);
                      }
                    }}
                    disabled={aiLoading}
                    style={{
                      display: 'flex', 
                      alignItems: 'center', 
                      justifyContent: 'center',
                      gap: '10px',
                      padding: '12px 35px',
                      fontSize: '1rem',
                      fontWeight: '600',
                      borderRadius: '50px',
                      background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                      boxShadow: '0 4px 15px rgba(102, 126, 234, 0.4)',
                      border: 'none',
                      cursor: 'pointer',
                      transition: 'all 0.3s ease'
                    }}
                    onMouseOver={e => {
                      e.currentTarget.style.transform = 'translateY(-2px)';
                      e.currentTarget.style.boxShadow = '0 6px 20px rgba(102, 126, 234, 0.5)';
                    }}
                    onMouseOut={e => {
                      e.currentTarget.style.transform = 'translateY(0)';
                      e.currentTarget.style.boxShadow = '0 4px 15px rgba(102, 126, 234, 0.4)';
                    }}
                  >
                    {aiLoading ? (
                      <>
                        <span className="spinner" style={{ width: '16px', height: '16px', borderWidth: '2px' }}></span>
                        در حال پردازش...
                      </>
                    ) : (
                      <>
                        <span style={{ fontSize: '1.2rem' }}>✨</span>
                        شروع تحلیل با AI
                      </>
                    )}
                  </button>
                  </div>

                  {/* AI Response */}
                  {aiAnalysis && (
                    <div style={{ 
                      marginTop: '20px', 
                      padding: '20px', 
                      background: 'linear-gradient(135deg, rgba(102, 126, 234, 0.1) 0%, rgba(118, 75, 162, 0.1) 100%)',
                      borderRadius: 'var(--radius)',
                      border: '1px solid rgba(102, 126, 234, 0.3)'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '15px' }}>
                        <div style={{ 
                          width: '28px', 
                          height: '28px', 
                          borderRadius: '50%', 
                          background: 'linear-gradient(135deg, #667eea 0%, #764ba2 100%)',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          color: 'white',
                          fontSize: '0.9rem'
                        }}>
                          ✨
                        </div>
                        <div>
                          <strong>پاسخ AI</strong>
                          <small style={{ display: 'block', color: 'var(--text-muted)', fontSize: '0.75rem' }}>
                            {new Date(aiAnalysis.timestamp).toLocaleString('fa-IR')}
                          </small>
                        </div>
                      </div>
                      <div style={{ 
                        whiteSpace: 'pre-wrap', 
                        lineHeight: '1.8',
                        color: 'var(--text-primary)'
                      }}>
                        {aiAnalysis.response}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Quick Analysis Cards */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '15px' }}>
                {/* Quick Analysis Buttons */}
                <div className="card">
                  <div className="card-header">
                    <h3>⚡ تحلیل سریع</h3>
                  </div>
                  <div style={{ padding: '15px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                    {[
                      { icon: '📊', label: 'تحلیل عملکرد کلی', query: 'عملکرد کلی سیستم را تحلیل کن' },
                      { icon: '👥', label: 'مقایسه تیم‌ها', query: 'عملکرد تیم‌ها را با هم مقایسه کن' },
                      { icon: '📈', label: 'روند هفتگی', query: 'روند گزارش‌ها در هفته اخیر چگونه بوده؟' },
                      { icon: '🏆', label: 'بهترین پروموترها', query: 'بهترین پروموترها از نظر عملکرد چه کسانی هستند؟' },
                      { icon: '⚠️', label: 'نقاط ضعف', query: 'نقاط ضعف و موارد نیازمند بهبود را شناسایی کن' },
                      { icon: '💡', label: 'پیشنهادات', query: 'برای بهبود عملکرد چه پیشنهاداتی داری؟' }
                    ].map((item, idx) => (
                      <button
                        key={idx}
                        className="action-btn"
                        onClick={() => setAiQuery(item.query)}
                        style={{ 
                          justifyContent: 'flex-start', 
                          textAlign: 'right',
                          padding: '12px 15px'
                        }}
                      >
                        <span style={{ fontSize: '1.2rem' }}>{item.icon}</span>
                        <span>{item.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* AI History */}
                <div className="card" style={{ flex: 1, minHeight: '200px' }}>
                  <div className="card-header">
                    <h3>📜 تاریخچه</h3>
                  </div>
                  <div style={{ padding: '15px', maxHeight: '300px', overflowY: 'auto' }}>
                    {aiHistory.length === 0 ? (
                      <div style={{ 
                        textAlign: 'center', 
                        color: 'var(--text-muted)', 
                        padding: '30px 15px',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '8px'
                      }}>
                        <span style={{ fontSize: '2rem', opacity: 0.4 }}>📜</span>
                        <p style={{ margin: 0, fontSize: '0.9rem' }}>هنوز تحلیلی انجام نشده</p>
                        <small>سوالات خود را بپرسید</small>
                      </div>
                    ) : (
                      <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
                        {aiHistory.map((item, idx) => (
                          <div 
                            key={idx}
                            onClick={() => setAiAnalysis(item)}
                            style={{ 
                              padding: '10px 15px',
                              background: 'var(--input-bg)',
                              borderRadius: 'var(--radius)',
                              cursor: 'pointer',
                              borderRight: '3px solid #667eea',
                              transition: 'all 0.2s'
                            }}
                          >
                            <div style={{ fontSize: '0.85rem', fontWeight: '500', marginBottom: '4px' }}>
                              {item.query.slice(0, 50)}{item.query.length > 50 ? '...' : ''}
                            </div>
                            <small style={{ color: 'var(--text-muted)' }}>
                              {new Date(item.timestamp).toLocaleString('fa-IR')}
                            </small>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Data Summary for AI */}
            <div className="card" style={{ marginTop: '20px' }}>
              <div className="card-header" style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ fontSize: '1.1rem' }}>📦</span>
                <h3>داده‌های آماده برای AI</h3>
              </div>
              <div style={{ padding: '20px' }}>
                <p style={{ color: 'var(--text-muted)', marginBottom: '20px' }}>
                  این داده‌ها به AI ارسال می‌شوند تا تحلیل‌های هوشمند انجام شود:
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(200px, 1fr))', gap: '15px' }}>
                  <div style={{ 
                    padding: '15px', 
                    background: 'var(--input-bg)', 
                    borderRadius: 'var(--radius)',
                    borderRight: '4px solid #f5aa1b'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '5px' }}>گزارش‌ها</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#f5aa1b' }}>{stats.totalReports}</div>
                  </div>
                  <div style={{ 
                    padding: '15px', 
                    background: 'var(--input-bg)', 
                    borderRadius: 'var(--radius)',
                    borderRight: '4px solid #3e3663'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '5px' }}>پروموترها</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#3e3663' }}>{stats.totalPromoters}</div>
                  </div>
                  <div style={{ 
                    padding: '15px', 
                    background: 'var(--input-bg)', 
                    borderRadius: 'var(--radius)',
                    borderRight: '4px solid #10b981'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '5px' }}>تراکنش‌ها</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#10b981' }}>{formatNumber(stats.totalAmount)}</div>
                  </div>
                  <div style={{ 
                    padding: '15px', 
                    background: 'var(--input-bg)', 
                    borderRadius: 'var(--radius)',
                    borderRight: '4px solid #6366f1'
                  }}>
                    <div style={{ fontSize: '0.85rem', color: 'var(--text-muted)', marginBottom: '5px' }}>تیم‌ها</div>
                    <div style={{ fontSize: '1.5rem', fontWeight: 'bold', color: '#6366f1' }}>{uniqueTeams.length}</div>
                  </div>
                </div>
                
                {/* API Endpoint Info */}
                <div style={{ 
                  marginTop: '20px', 
                  padding: '15px', 
                  background: 'rgba(102, 126, 234, 0.1)', 
                  borderRadius: 'var(--radius)',
                  border: '1px dashed #667eea'
                }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '10px' }}>
                    <span style={{ fontSize: '1.2rem' }}>🔌</span>
                    <strong>اتصال API هوش مصنوعی</strong>
                  </div>
                  <code style={{ 
                    display: 'block', 
                    padding: '10px 15px', 
                    background: 'var(--card-bg)', 
                    borderRadius: '6px',
                    fontSize: '0.85rem',
                    direction: 'ltr',
                    textAlign: 'left'
                  }}>
                    POST {API_URL}/admin/ai-analyze
                  </code>
                  <small style={{ color: 'var(--text-muted)', display: 'block', marginTop: '10px' }}>
                    💡 برای فعال‌سازی AI، endpoint بالا را در backend پیاده‌سازی کنید
                  </small>
                </div>
              </div>
            </div>
          </div>
        )}

      </main>
    </div>
  );
};

export default AdminPanel;
