import React from "react";
import Icon from "./Icon.jsx";

export default function Button({ variant = "ghost", icon, children, onClick, style, className = "", ...buttonProps }) {
  return (
    <button
      type="button"
      className={`ws-btn ws-btn--${variant}${!children ? " ws-btn--icon" : ""} ${className}`}
      onClick={onClick}
      style={style}
      {...buttonProps}
    >
      {icon && <Icon name={icon} size={15} />}
      {children}
    </button>
  );
}
