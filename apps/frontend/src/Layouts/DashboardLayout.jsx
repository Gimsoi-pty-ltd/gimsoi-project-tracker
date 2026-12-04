import { useState } from "react";
import Sidebar from "../Components/Common/SideBar";
import { Outlet, useLocation } from "react-router-dom";
import TopBar from "../Components/Common/TopBar";
import NotificationsDrawer from "../Components/Common/NotificationsDrawer";

const DashboardLayout = ({ children }) => {
    const location = useLocation();

    const isProjectIntelligence =
          location.pathname === "/project-intelligence";

    const [sidebarOpen, setSidebarOpen] = useState(false);
    const [notificationsOpen, setNotificationsOpen] = useState(false);
    const [notifications, setNotifications] = useState([]);
    const [loadingActions, setLoadingActions] = useState({});

    return (
        <div className="min-h-screen bg-[#F8FAFC]" style={{ fontFamily: "Arial, sans-serif" }}>
           
           {!isProjectIntelligence && (

            <TopBar
                onMenuClick={() => setSidebarOpen(true)}
                 onNotificationClick={() => setNotificationsOpen(true)}
             unreadCount={notifications.filter((notification) => !notification.isRead).length}
            />
 )}
            <Sidebar
                isOpen={sidebarOpen}
                onClose={() => setSidebarOpen(false)}
            />
       
           {notificationsOpen && (
            <NotificationsDrawer
             isOpen={notificationsOpen}
             onClose={() => setNotificationsOpen(false)}
             notifications={notifications}
             loadingActions={loadingActions}
             onAction={handleNotificationAction}
/>
            )}

            <div className="min-h-screen overflow-x-hidden">
                {children || <Outlet />}
            </div>
        </div>
    );
};

export default DashboardLayout;