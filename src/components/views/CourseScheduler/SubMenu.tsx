// React imports
import React from "react";
import { connect, ConnectedProps } from "react-redux";

// Component imports
import "../../stylesheets/SubMenu.css";

// Redux (Selector, Reducer, Actions) imports
import { doSubmenuChange } from "../../../actions/schedulerUtils";
import { getCurrSubMenu } from "../../../selectors/schedulerUtils";
import type { AppDispatch, RootState } from "../../../lib/store";

const mapStateToProps = (state: RootState) => ({
  active: getCurrSubMenu(state),
});

const mapDispatchToProps = (dispatch: AppDispatch) => ({
  handler: (newState: string) => dispatch(doSubmenuChange(newState)),
});

const connector = connect(mapStateToProps, mapDispatchToProps);

type ListItemProps = {
  image: string;
  text: string;
  className: string;
};

const SubMenu = ({ handler, active }: ConnectedProps<typeof connector>) => {
  const checkSelected = (string: string) => {
    return active === string ? "" : "unselected";
  };

  const ListItem = ({ image, text, className }: ListItemProps) => {
    const classes = `list-item ${className}`;
    return (
      <li className={classes}>
        <div onClick={() => handler(text)} role="presentation">
          <i className="material-icons">{image}</i>
          <div>{text}</div>
        </div>
      </li>
    );
  };

  return (
    <div className="submenu">
      <div className="submenu-container">
        <ul>
          <ListItem
            image="calendar_today"
            text="Timetable"
            className={checkSelected("Timetable")}
          />
          <ListItem
            image="filter_none"
            text="Catalog"
            className={checkSelected("Catalog")}
          />
        </ul>
      </div>
    </div>
  );
};

export default connector(SubMenu);
