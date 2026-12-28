// React imports
import React, { useState } from "react";
import "../../stylesheets/Accordion.css";

// Simple component that takes in a header and children, with the ability to show or hide children.
type AccordionProps = {
  children: React.ReactElement;
  header: string;
  startsHidden?: boolean;
};

const Accordion = ({
  children,
  header,
  startsHidden = true,
}: AccordionProps) => {
  const [hidden, setHidden] = useState(startsHidden);

  return (
    <div className="accordion">
      <div
        className="accordion-header"
        onClick={() => setHidden(!hidden)}
        role="presentation"
      >
        {header}
        <span className="accordion-arrow">
          {hidden ? (
            <i className="material-icons">expand_more</i>
          ) : (
            <i className="material-icons">expand_less</i>
          )}
        </span>
      </div>
      <div className="accordion-children" hidden={hidden}>
        {children}
      </div>
    </div>
  );
};

export default Accordion;
