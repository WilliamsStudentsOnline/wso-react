// React imports
import React from "react";

// Component imports
import "../../stylesheets/Notification.css";

// Redux (Selector, Reducer, Actions) imports
import { connect, ConnectedProps } from "react-redux";
import { removeNotif } from "../../../actions/schedulerUtils";
import { SUCCESS, WARNING, FAILURE } from "../../../constants/actionTypes";
import type { AppDispatch } from "../../../lib/store";
import type { Notification as NotificationType } from "../../../lib/scheduler";

const mapDispatchToProps = (dispatch: AppDispatch) => ({
  removeNotification: (notification: NotificationType) =>
    dispatch(removeNotif(notification)),
});

const connector = connect(null, mapDispatchToProps);

type NotificationProps = ConnectedProps<typeof connector> & NotificationType;

const Notification = ({
  notifType,
  title,
  body,
  removeNotification,
}: NotificationProps) => {
  const getStyle = () => {
    switch (notifType) {
      case SUCCESS:
        return { borderTop: "2px solid var(--status-success)" };
      case WARNING:
        return { borderTop: "2px solid var(--status-warning)" };
      case FAILURE:
        return { borderTop: "2px solid var(--status-danger)" };
      default:
        return {};
    }
  };

  const handler = () => {
    removeNotification({ notifType, title, body });
  };

  return (
    <div className="notification" style={getStyle()}>
      <div className="row notification-title">{title}</div>
      <div className="row notification-body">{body}</div>
      <div className="row notification-ack">
        <button onClick={handler} type="button">
          Close
        </button>
      </div>
    </div>
  );
};

export default connector(Notification);
