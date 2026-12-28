// React imports
import React from "react";

// Component imports
import "../../stylesheets/Checkbox.css";

// Simple checkbox component.
type CheckboxProps = {
  onClick?: React.ChangeEventHandler<HTMLInputElement>;
  checked: number | boolean | string;
};

const Checkbox = ({ onClick, checked }: CheckboxProps) => {
  return (
    <input type="checkbox" onChange={onClick} checked={checked !== false} />
  );
};

export default Checkbox;
