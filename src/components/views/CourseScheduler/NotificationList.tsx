// React imports
import React from "react";
import { connect, ConnectedProps } from "react-redux";

// Component imports
import Notification from "./Notification";
import "../../stylesheets/NotificationList.css";

// Redux (Selector, Reducer, Actions) imports
import { getNotifications } from "../../../selectors/schedulerUtils";
import type { RootState } from "../../../lib/store";

const mapStateToProps = (state: RootState) => ({
  notifications: getNotifications(state),
});

const connector = connect(mapStateToProps);

const NotificationList = ({
  notifications,
}: ConnectedProps<typeof connector>) => {
  return (
    <div className="notification-list">
      {(notifications || []).map((notification) => (
        <Notification
          title={notification.title}
          body={notification.body}
          notifType={notification.notifType}
          key={notification.body}
        />
      ))}
    </div>
  );
};

export default connector(NotificationList);
