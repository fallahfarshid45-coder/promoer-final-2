import React, { useState, useEffect } from 'react';
import './ReviewModal.css';

const ReviewModal = ({
  isOpen,
  onClose,
  formData,
  onSubmit,
  onUpdate,
  formatNumber,
  unformatNumber
}) => {
  const [activeTab, setActiveTab] = useState('basic');
  const [localData, setLocalData] = useState({});

  useEffect(() => {
    if (isOpen && formData) {
      setLocalData({ ...formData });
      setActiveTab('basic');
    }
  }, [isOpen, formData]);

  if (!isOpen) return null;

  const tabs = [
    { id: 'basic', label: 'اطلاعات فروشگاه' },
    { id: 'seller', label: 'اطلاعات فروشنده' },
    { id: 'transaction', label: 'تراکنش' },
  ];

  const handleInputChange = (field, value) => {
    setLocalData(prev => ({
      ...prev,
      [field]: value
    }));
  };

  const handleSubmit = () => {
    onUpdate(localData);
    onSubmit(localData);
  };

  const handleClose = () => {
    onUpdate(localData);
    onClose();
  };

  return (
    <div className="review-modal-overlay" onClick={handleClose}>
      <div className="review-modal" onClick={e => e.stopPropagation()}>
        {/* Header */}
        <div className="review-modal-header">
          <h2>بررسی و ثبت گزارش</h2>
          <button className="review-close-btn" onClick={handleClose}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Tabs */}
        <div className="review-tabs">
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

        {/* Content */}
        <div className="review-modal-content">
          {activeTab === 'basic' && (
            <div className="review-section fade-in">
              <div className="review-grid">
                <div className="review-field">
                  <label>نام یا پلاک فروشگاه</label>
                  <input
                    type="text"
                    className="review-input"
                    value={localData.store_name || ''}
                    onChange={e => handleInputChange('store_name', e.target.value)}
                    placeholder="نام فروشگاه"
                  />
                </div>
                <div className="review-field">
                  <label>نوع کسب و کار</label>
                  <select
                    className="review-input"
                    value={localData.business_type || ''}
                    onChange={e => handleInputChange('business_type', e.target.value)}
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
                <div className="review-field">
                  <label>خیابان / طبقه</label>
                  <input
                    type="text"
                    className="review-input"
                    value={localData.address_floor || ''}
                    onChange={e => handleInputChange('address_floor', e.target.value)}
                    placeholder="خیابان / طبقه"
                  />
                </div>
                <div className="review-field">
                  <label>تجربه آنلاین شاپ</label>
                  <select
                    className="review-input"
                    value={localData.online_shop_experience || ''}
                    onChange={e => handleInputChange('online_shop_experience', e.target.value)}
                  >
                    <option value="">انتخاب کنید</option>
                    <option value="دارد">دارد</option>
                    <option value="ندارد">ندارد</option>
                  </select>
                </div>
                <div className="review-field full-width">
                  <label>لوکیشن</label>
                  <input
                    type="text"
                    className="review-input"
                    value={localData.location || ''}
                    onChange={e => handleInputChange('location', e.target.value)}
                    placeholder="لوکیشن"
                    dir="ltr"
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'seller' && (
            <div className="review-section fade-in">
              <div className="review-grid">
                <div className="review-field">
                  <label>شماره فروشنده</label>
                  <input
                    type="tel"
                    className="review-input"
                    value={localData.seller_number || ''}
                    onChange={e => handleInputChange('seller_number', e.target.value)}
                    placeholder="شماره فروشنده"
                    dir="ltr"
                  />
                </div>
                <div className="review-field">
                  <label>سمت</label>
                  <select
                    className="review-input"
                    value={localData.seller_role || ''}
                    onChange={e => handleInputChange('seller_role', e.target.value)}
                  >
                    <option value="">انتخاب کنید</option>
                    <option value="فروشنده">فروشنده</option>
                    <option value="صاحب مغازه">صاحب مغازه</option>
                  </select>
                </div>
                <div className="review-field">
                  <label>پکیج انتخابی</label>
                  <select
                    className="review-input"
                    value={localData.online_shop_status || ''}
                    onChange={e => handleInputChange('online_shop_status', e.target.value)}
                  >
                    <option value="">انتخاب کنید</option>
                    <option value="پکیج شماره 1">پکیج شماره 1</option>
                    <option value="پکیج شماره 2">پکیج شماره 2</option>
                    <option value="پکیج شماره 3">پکیج شماره 3</option>
                  </select>
                </div>
                <div className="review-field full-width">
                  <label>توضیحات</label>
                  <textarea
                    className="review-input review-textarea"
                    value={localData.note || ''}
                    onChange={e => handleInputChange('note', e.target.value)}
                    placeholder="توضیحات تکمیلی..."
                    rows={3}
                  />
                </div>
              </div>
            </div>
          )}

          {activeTab === 'transaction' && (
            <div className="review-section fade-in">
              <div className="review-grid">
                <div className="review-field">
                  <label>درصد تخفیف</label>
                  <select
                    className="review-input"
                    value={localData.discount_amount || ''}
                    onChange={e => handleInputChange('discount_amount', e.target.value)}
                  >
                    <option value="">انتخاب کنید</option>
                    <option value="0">0%</option>
                    <option value="20">20%</option>
                    <option value="50">50%</option>
                    <option value="70">70%</option>
                    <option value="100">100%</option>
                  </select>
                </div>
                <div className="review-field">
                  <label>مبلغ تراکنش (تومان)</label>
                  <div className="review-input-wrapper">
                    <input
                      type="text"
                      className="review-input"
                      value={formatNumber ? formatNumber(localData.transaction_amount || '') : (localData.transaction_amount || '')}
                      onChange={e => {
                        const raw = unformatNumber ? unformatNumber(e.target.value) : e.target.value;
                        handleInputChange('transaction_amount', raw);
                      }}
                      placeholder="مبلغ تراکنش"
                      dir="ltr"
                    />
                    <span className="input-suffix">تومان</span>
                  </div>
                </div>
                <div className="review-field">
                  <label>تاریخ</label>
                  <input
                    type="text"
                    className="review-input"
                    value={localData.date || ''}
                    readOnly
                    placeholder="تاریخ"
                  />
                </div>
                <div className="review-field">
                  <label>ساعت</label>
                  <input
                    type="text"
                    className="review-input"
                    value={localData.time || ''}
                    readOnly
                    placeholder="ساعت"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Summary */}
        <div className="review-summary">
          <div className="summary-card">
            <span className="summary-label">فروشگاه</span>
            <span className="summary-value">{localData.store_name || '-'}</span>
          </div>
          <div className="summary-card">
            <span className="summary-label">تخفیف</span>
            <span className="summary-value">{localData.discount_amount ? `${localData.discount_amount}%` : '-'}</span>
          </div>
          <div className="summary-card">
            <span className="summary-label">مبلغ</span>
            <span className="summary-value">{localData.transaction_amount ? (formatNumber ? formatNumber(localData.transaction_amount) : localData.transaction_amount) : '-'}</span>
          </div>
        </div>

        {/* Footer */}
        <div className="review-modal-footer">
          <button className="review-btn review-btn-cancel" onClick={handleClose}>
            بازگشت
          </button>
          <button className="review-btn review-btn-submit" onClick={handleSubmit}>
            <svg xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24" strokeWidth={2} stroke="currentColor" style={{width: '18px', height: '18px'}}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M4.5 12.75l6 6 9-13.5" />
            </svg>
            ثبت گزارش
          </button>
        </div>
      </div>
    </div>
  );
};

export default ReviewModal;
