import authReducer from "../lib/authSlice";

const rootReducer = {
  authState: authReducer,
};

export default rootReducer;
export { authReducer };
