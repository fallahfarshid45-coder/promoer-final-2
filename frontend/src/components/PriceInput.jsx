import React, { useState, useEffect } from 'react';

const PriceInput = ({ 
  value, 
  onChange, 
  name, 
  placeholder = "مبلغ تراکنش",
  className = "",
  filled = false
}) => {
  const [displayValue, setDisplayValue] = useState('');

  // Format number with thousand separators
  const formatWithSeparator = (num) => {
    if (!num) return '';
    const numStr = num.toString().replace(/[^\d]/g, '');
    return numStr.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  };

  // Update display when value prop changes
  useEffect(() => {
    setDisplayValue(formatWithSeparator(value));
  }, [value]);

  const handleChange = (e) => {
    const rawValue = e.target.value.replace(/,/g, '');
    
    // Only allow numbers
    if (rawValue && !/^\d*$/.test(rawValue)) {
      return;
    }
    
    const formatted = formatWithSeparator(rawValue);
    setDisplayValue(formatted);
    
    // Pass raw number to parent
    if (onChange) {
      onChange({
        target: {
          name: name,
          value: rawValue
        }
      });
    }
  };

  return (
    <div className="price-input-wrapper">
      <input
        type="text"
        inputMode="numeric"
        name={name}
        value={displayValue}
        onChange={handleChange}
        placeholder={placeholder}
        className={`input-field price-input ${className} ${filled ? 'filled' : ''}`}
        dir="ltr"
      />
      <span className="price-suffix">تومان</span>
    </div>
  );
};

export default PriceInput;
