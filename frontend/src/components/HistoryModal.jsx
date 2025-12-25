import React, { useState, useEffect, useCallback } from 'react';
import axios from 'axios';
import DatePicker from 'react-multi-date-picker';
import persian from 'react-date-object/calendars/persian';
import persian_fa from 'react-date-object/locales/persian_fa';
import './HistoryModal.css';

const HistoryModal = ({
  isOpen,
  onClose,
  token,
  API_URL,
  formatNumber,
  unformatNumber,
  onToast
}) => {
  const [reports, setReports] = useState([]);
  const [loading, setLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedDate, setSelectedDate] = useState(null);
  const [expandedId, setExpandedId] = useState(null);
  const [editingReport, setEditingReport] = useState(null);
  const [deleteConfirm, setDeleteConfirm] = useState(null);
  const [activeTab, setActiveTab] = useState('basic');

  const fetchReports = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await axios.get(`${API_URL}/forms/history`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      setReports(res.data || []);
    } catch (err) {
      console.error('Error fetching reports:', err);
      onToast('error', 'خطا در دریافت گزارش‌ها');
    } finally {
      setLoading(false);
    }
  }, [token, API_URL, onToast]);

  useEffect(() => {
    if (isOpen) {
      fetchReports();
    }
  }, [isOpen, fetchReports]);

  const filteredReports = reports.filter(report => {
    const matchesSearch = !searchQuery || 
      (report.store_name && report.store_name.includes(searchQuery)) ||
      (report.business_type && report.business_type.includes(searchQuery)) ||
      (report.address_floor && report.address_floor.includes(searchQuery));
    
    const matchesDate = !selectedDate || report.date === selectedDate;
    
    return matchesSearch && matchesDate;
  });

  const handleEdit = (report) => {
    setEditingReport({ ...report });
    setActiveTab('basic');
  };

  const handleSaveEdit = async () => {
    if (!editingReport) return;
    try {
      // Ensure all required fields are present
      const payload = {
        date: editingReport.date || '',
        team_name: editingReport.team_name || '',
        promoter_name: editingReport.promoter_name || '',
        supervisor_name: editingReport.supervisor_name || '',
        online_shop_status: editingReport.online_shop_status || '',
        row_number: editingReport.row_number || '',
        time: editingReport.time || '',
        location: editingReport.location || '',
        address_floor: editingReport.address_floor || '',
        store_name: editingReport.store_name || '',
        business_type: editingReport.business_type || '',
        seller_number: editingReport.seller_number || '',
        online_shop_experience: editingReport.online_shop_experience || '',
        seller_role: editingReport.seller_role || '',
        discount_amount: editingReport.discount_amount || '',
        transaction_amount: editingReport.transaction_amount || '',
        note: editingReport.note || '',
        images: editingReport.images || []
      };

      await axios.put(`${API_URL}/forms/update/${editingReport.id}`, payload, {
        headers: { Authorization: `Bearer ${token}` }
      });
      onToast('success', 'گزارش با موفقیت ویرایش شد');
      setEditingReport(null);
      fetchReports();
    } catch (err) {
      console.error('Error updating report:', err);
      onToast('error', 'خطا در ویرایش گزارش');
    }
  };

  const handleDelete = async (id) => {
    try {
      await axios.delete(`${API_URL}/forms/delete/${id}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      onToast('success', 'گزارش حذف شد');
      setDeleteConfirm(null);
      fetchReports();
    } catch (err) {
      console.error('Error deleting report:', err);
      onToast('error', 'خطا در حذف گزارش');
    }
  };

  const tabs = [
    { id: 'basic', label: 'اطلاعات فروشگاه' },
    { id: 'seller', label: 'اطلاعات فروشنده' },
    { id: 'transaction', label: 'تراکنش' },
  ];

  if (!isOpen) return null;

  return (
    <div className="history-modal-overlay" onClick={onClose}>
      <div className="history-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="history-header">
          <div className="history-header-content">
            <span className="history-icon">📋</span>
            <div>
              <h2>تاریخچه گزارش‌ها</h2>
              <p>{reports.length} گزارش ثبت شده</p>
            </div>
          </div>
          <button className="history-close-btn" onClick={onClose}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Filters */}
        <div className="history-filters">
          <div className="search-box">
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
            </svg>
            <input
              type="text"
              placeholder="جستجو..."
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
            />
            {searchQuery && (
              <button className="clear-search" onClick={() => setSearchQuery('')}>×</button>
            )}
          </div>
          <div className="date-filter">
            <DatePicker
              calendar={persian}
              locale={persian_fa}
              value={selectedDate}
              onChange={date => setSelectedDate(date?.format?.() || null)}
              placeholder="فیلتر تاریخ"
              inputClass="date-filter-input"
            />
            {selectedDate && (
              <button className="clear-date" onClick={() => setSelectedDate(null)}>×</button>
            )}
          </div>
        </div>

        {/* Content */}
        <div className="history-content">
          {loading ? (
            <div className="history-loading">
              <div className="loading-spinner"></div>
              <p>در حال بارگذاری...</p>
            </div>
          ) : filteredReports.length === 0 ? (
            <div className="history-empty">
              <div className="empty-icon">📭</div>
              <h3>گزارشی یافت نشد</h3>
              <p>هنوز گزارشی ثبت نکرده‌اید</p>
            </div>
          ) : (
            <div className="history-list">
              {filteredReports.map((report, index) => (
                <div 
                  key={report.id} 
                  className={`history-card ${expandedId === report.id ? 'selected' : ''}`}
                  style={{ animationDelay: `${index * 0.05}s` }}
                >
                  <div className="card-main" onClick={() => setExpandedId(expandedId === report.id ? null : report.id)}>
                    <div className="card-header-row">
                      <div className="store-info">
                        <span className="store-icon">🏪</span>
                        <span className="store-name">{report.store_name || 'بدون نام'}</span>
                      </div>
                      <div className="card-date">
                        <span>{report.date}</span>
                        <span className="time">{report.time}</span>
                      </div>
                    </div>
                    <div className="card-tags">
                      {report.business_type && <span className="tag tag-business">{report.business_type}</span>}
                      {report.seller_role && <span className="tag tag-role">{report.seller_role}</span>}
                      {report.transaction_amount && (
                        <span className="tag tag-amount">{formatNumber(report.transaction_amount)} تومان</span>
                      )}
                    </div>
                    <div className="card-expand-icon">
                      <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" className={expandedId === report.id ? 'rotated' : ''}>
                        <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 8.25l-7.5 7.5-7.5-7.5" />
                      </svg>
                    </div>
                  </div>

                  {expandedId === report.id && (
                    <div className="card-details">
                      <div className="details-grid">
                        <div className="detail-item">
                          <span className="detail-label">خیابان / طبقه</span>
                          <span className="detail-value">{report.address_floor || '-'}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">شماره فروشنده</span>
                          <span className="detail-value">{report.seller_number || '-'}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">تجربه آنلاین شاپ</span>
                          <span className="detail-value">{report.online_shop_experience || '-'}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">پکیج انتخابی</span>
                          <span className="detail-value">{report.online_shop_status || '-'}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">درصد تخفیف</span>
                          <span className="detail-value">{report.discount_amount ? `${report.discount_amount}%` : '-'}</span>
                        </div>
                        <div className="detail-item">
                          <span className="detail-label">نام تیم</span>
                          <span className="detail-value">{report.team_name || '-'}</span>
                        </div>
                        {report.location && (
                          <div className="detail-item full-width">
                            <span className="detail-label">لوکیشن</span>
                            <a href={report.location} target="_blank" rel="noopener noreferrer" className="location-link">
                              <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" d="M15 10.5a3 3 0 11-6 0 3 3 0 016 0z" />
                                <path strokeLinecap="round" strokeLinejoin="round" d="M19.5 10.5c0 7.142-7.5 11.25-7.5 11.25S4.5 17.642 4.5 10.5a7.5 7.5 0 1115 0z" />
                              </svg>
                              مشاهده روی نقشه
                            </a>
                          </div>
                        )}
                        {report.note && (
                          <div className="detail-item full-width">
                            <span className="detail-label">توضیحات</span>
                            <span className="detail-value note">{report.note}</span>
                          </div>
                        )}
                      </div>
                      <div className="card-actions">
                        <button className="action-btn edit-btn" onClick={() => handleEdit(report)}>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931zm0 0L19.5 7.125M18 14v4.75A2.25 2.25 0 0115.75 21H5.25A2.25 2.25 0 013 18.75V8.25A2.25 2.25 0 015.25 6H10" />
                          </svg>
                          ویرایش
                        </button>
                        <button className="action-btn delete-btn" onClick={() => setDeleteConfirm(report.id)}>
                          <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={1.5} stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0" />
                          </svg>
                          حذف
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Edit Modal - Updated to match ReviewModal structure */}
        {editingReport && (
          <div className="edit-overlay" onClick={() => setEditingReport(null)}>
            <div className="edit-modal" onClick={e => e.stopPropagation()}>
              <div className="edit-header">
                <h3>✏️ ویرایش گزارش</h3>
                <button className="edit-close" onClick={() => setEditingReport(null)}>×</button>
              </div>

              {/* Tabs */}
              <div className="review-tabs" style={{ padding: '0 20px', marginTop: '10px' }}>
                {tabs.map(tab => (
                  <button
                    key={tab.id}
                    className={`review-tab ${activeTab === tab.id ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab.id)}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="edit-content">
                {activeTab === 'basic' && (
                  <div className="edit-grid">
                    <div className="edit-field">
                      <label>نام یا پلاک فروشگاه</label>
                      <input
                        type="text"
                        className="edit-input"
                        value={editingReport.store_name || ''}
                        onChange={e => setEditingReport({...editingReport, store_name: e.target.value})}
                        placeholder="نام فروشگاه"
                      />
                    </div>
                    <div className="edit-field">
                      <label>نوع کسب و کار</label>
                      <select
                        className="edit-input"
                        value={editingReport.business_type || ''}
                        onChange={e => setEditingReport({...editingReport, business_type: e.target.value})}
                      >
                        <option value="">انتخاب کنید</option>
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
                    <div className="edit-field">
                      <label>خیابان / طبقه</label>
                      <input
                        type="text"
                        className="edit-input"
                        value={editingReport.address_floor || ''}
                        onChange={e => setEditingReport({...editingReport, address_floor: e.target.value})}
                        placeholder="خیابان / طبقه"
                      />
                    </div>
                    <div className="edit-field">
                      <label>تجربه آنلاین شاپ</label>
                      <select
                        className="edit-input"
                        value={editingReport.online_shop_experience || ''}
                        onChange={e => setEditingReport({...editingReport, online_shop_experience: e.target.value})}
                      >
                        <option value="">انتخاب کنید</option>
                        <option value="دارد">دارد</option>
                        <option value="ندارد">ندارد</option>
                      </select>
                    </div>
                    <div className="edit-field full">
                      <label>لوکیشن</label>
                      <input
                        type="text"
                        className="edit-input"
                        value={editingReport.location || ''}
                        onChange={e => setEditingReport({...editingReport, location: e.target.value})}
                        placeholder="لوکیشن"
                        dir="ltr"
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'seller' && (
                  <div className="edit-grid">
                    <div className="edit-field">
                      <label>شماره فروشنده</label>
                      <input
                        type="tel"
                        className="edit-input"
                        value={editingReport.seller_number || ''}
                        onChange={e => setEditingReport({...editingReport, seller_number: e.target.value})}
                        placeholder="شماره فروشنده"
                        dir="ltr"
                      />
                    </div>
                    <div className="edit-field">
                      <label>سمت</label>
                      <select
                        className="edit-input"
                        value={editingReport.seller_role || ''}
                        onChange={e => setEditingReport({...editingReport, seller_role: e.target.value})}
                      >
                        <option value="">انتخاب کنید</option>
                        <option value="فروشنده">فروشنده</option>
                        <option value="صاحب مغازه">صاحب مغازه</option>
                      </select>
                    </div>
                    <div className="edit-field">
                      <label>پکیج انتخابی</label>
                      <select
                        className="edit-input"
                        value={editingReport.online_shop_status || ''}
                        onChange={e => setEditingReport({...editingReport, online_shop_status: e.target.value})}
                      >
                        <option value="">انتخاب کنید</option>
                        <option value="پکیج شماره 1">پکیج شماره 1</option>
                        <option value="پکیج شماره 2">پکیج شماره 2</option>
                        <option value="پکیج شماره 3">پکیج شماره 3</option>
                      </select>
                    </div>
                    <div className="edit-field full">
                      <label>توضیحات</label>
                      <textarea
                        className="edit-input"
                        value={editingReport.note || ''}
                        onChange={e => setEditingReport({...editingReport, note: e.target.value})}
                        placeholder="توضیحات"
                        rows={3}
                      />
                    </div>
                  </div>
                )}

                {activeTab === 'transaction' && (
                  <div className="edit-grid">
                    <div className="edit-field">
                      <label>درصد تخفیف</label>
                      <select
                        className="edit-input"
                        value={editingReport.discount_amount || ''}
                        onChange={e => setEditingReport({...editingReport, discount_amount: e.target.value})}
                      >
                        <option value="">انتخاب کنید</option>
                        <option value="0">0%</option>
                        <option value="20">20%</option>
                        <option value="50">50%</option>
                        <option value="70">70%</option>
                        <option value="100">100%</option>
                      </select>
                    </div>
                    <div className="edit-field">
                      <label>مبلغ تراکنش (تومان)</label>
                      <input
                        type="text"
                        className="edit-input"
                        value={formatNumber(editingReport.transaction_amount || '')}
                        onChange={e => setEditingReport({...editingReport, transaction_amount: unformatNumber(e.target.value)})}
                        placeholder="مبلغ تراکنش"
                        dir="ltr"
                      />
                    </div>
                    <div className="edit-field">
                      <label>تاریخ</label>
                      <input
                        type="text"
                        className="edit-input"
                        value={editingReport.date || ''}
                        readOnly
                        placeholder="تاریخ"
                      />
                    </div>
                    <div className="edit-field">
                      <label>ساعت</label>
                      <input
                        type="text"
                        className="edit-input"
                        value={editingReport.time || ''}
                        readOnly
                        placeholder="ساعت"
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="edit-footer">
                <button className="edit-btn cancel" onClick={() => setEditingReport(null)}>
                  انصراف
                </button>
                <button className="edit-btn save" onClick={handleSaveEdit}>
                  <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
                    <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
                  </svg>
                  ذخیره تغییرات
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Delete Confirmation */}
        {deleteConfirm && (
          <div className="delete-overlay" onClick={() => setDeleteConfirm(null)}>
            <div className="delete-modal" onClick={e => e.stopPropagation()}>
              <div className="delete-icon">🗑️</div>
              <h3>حذف گزارش</h3>
              <p>آیا از حذف این گزارش اطمینان دارید؟</p>
              <div className="delete-actions">
                <button className="delete-btn-cancel" onClick={() => setDeleteConfirm(null)}>
                  انصراف
                </button>
                <button className="delete-btn-confirm" onClick={() => handleDelete(deleteConfirm)}>
                  حذف
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default HistoryModal;
