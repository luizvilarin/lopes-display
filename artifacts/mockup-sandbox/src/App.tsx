import { useEffect, useState } from "react";
import { adminSession } from "@/services/adminSession";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { ProfileSelection } from "@/components/mockups/lopes-tv/ProfileSelection";
import { UnifiedAdmin } from "@/pages/UnifiedAdmin";
import { LopesSignage } from "@/components/mockups/lopes-tv/LopesSignage";

// Protected Route Wrapper for Admin
function AdminRoute({ children }: { children: React.ReactNode }) {
  const [state,setState]=useState<"loading"|"authorized"|"denied">("loading");
  useEffect(()=>{
    let live=true;
    adminSession.status().then(({authorized})=>{if(live)setState(authorized?"authorized":"denied");})
      .catch(()=>{if(live)setState("denied");});
    return()=>{live=false;};
  },[]);
  if(state==="loading")return <div style={{background:"#0A0A0F",color:"#fff",height:"100vh",display:"grid",placeItems:"center"}}>Verificando acesso…</div>;
  if(state==="denied")return <Navigate to="/" replace />;
  return <>{children}</>;
}

// Protected Route Wrapper for Unit
function UnitRoute({ children }: { children: React.ReactNode }) {
  const isSelected = !!localStorage.getItem("lopes_selected_unit");
  if (!isSelected) {
    return <Navigate to="/" replace />;
  }
  return <>{children}</>;
}

function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<ProfileSelection />} />
        
        {/* Hub / Dashboard for Units -> directly to LopesSignage */}
        <Route 
          path="/hub" 
          element={
            <UnitRoute>
              <LopesSignage />
            </UnitRoute>
          } 
        />
        
        {/* Unified Admin Panel */}
        <Route 
          path="/admin" 
          element={
            <AdminRoute>
              <UnifiedAdmin />
            </AdminRoute>
          } 
        />

        {/* Fallback */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;

