import React, { useState } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { Menu, X, ChevronRight } from 'lucide-react';
import logo from '../../assets/rokologin-removebg-preview.webp';
import { useContentSections, sectionPath } from '../../services/contentSections';

const WebsiteHeader = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  // Articles, Blogs and any section added in the CMS, in the admin's order.
  const navSections = useContentSections().filter((section) => section.showInNav);

  const handleScrollTo = (e, id) => {
    e.preventDefault();
    setIsMobileMenuOpen(false);

    if (location.pathname === '/' || location.pathname === '/home') {
      if (id === 'home') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else {
        const element = document.getElementById(id);
        if (element) {
          const yOffset = -50; 
          const y = element.getBoundingClientRect().top + window.pageYOffset + yOffset;
          window.scrollTo({ top: y, behavior: 'smooth' });
        }
      }
    } else {
      navigate('/', { state: { scrollTo: id } });
    }
  };

  return (
    <>
      {/* Flat Transparent Navbar */}
      <div className="fixed top-0 left-0 w-full z-[100] px-4 md:px-12 flex items-center bg-white py-1.5 shadow-xl">
        <nav className="flex items-center justify-between w-full max-w-7xl mx-auto">
          <div className="flex items-center gap-3">
            <Link to="/" onClick={(e) => handleScrollTo(e, 'home')}>
              <div className="h-10 w-10 md:h-12 md:w-12 overflow-hidden flex-shrink-0">
                <img src={logo} alt="Logo Icon" className="h-full w-full object-cover" />
              </div>
            </Link>
          </div>

          {/* Desktop Menu */}
          <div className="hidden lg:flex items-center gap-5 xl:gap-10 whitespace-nowrap text-[12px] xl:text-[13px] font-medium tracking-widest uppercase text-slate-700">
            <a onClick={(e) => handleScrollTo(e, 'home')} className="relative pb-1 transition-colors hover:text-[#065f46] group cursor-pointer">
              HOME
              <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-[#065f46] transition-all duration-300 group-hover:w-full"></span>
            </a>
            {/* Destination weddings: the wedding app's destinations list. */}
            <Link to="/wedding/destinations" className="relative pb-1 transition-colors hover:text-[#065f46] group whitespace-nowrap">
              DESTINATION
              <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-[#065f46] transition-all duration-300 group-hover:w-full"></span>
            </Link>
            <a onClick={(e) => handleScrollTo(e, 'feature')} className="relative pb-1 transition-colors hover:text-[#065f46] group cursor-pointer">
              SERVICES
              <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-[#065f46] transition-all duration-300 group-hover:w-full"></span>
            </a>
            <a onClick={(e) => handleScrollTo(e, 'about')} className="relative pb-1 transition-colors hover:text-[#065f46] group cursor-pointer">
              ABOUT US
              <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-[#065f46] transition-all duration-300 group-hover:w-full"></span>
            </a>
            <a onClick={(e) => handleScrollTo(e, 'staff')} className="relative pb-1 transition-colors hover:text-[#065f46] group cursor-pointer">
              OUR STAFF
              <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-[#065f46] transition-all duration-300 group-hover:w-full"></span>
            </a>
            {navSections.map((section) => (
              <Link key={section._id} to={sectionPath(section)} className="relative pb-1 transition-colors hover:text-[#065f46] group whitespace-nowrap">
                {section.navLabel}
                <span className="absolute bottom-0 left-0 w-0 h-[2px] bg-[#065f46] transition-all duration-300 group-hover:w-full"></span>
              </Link>
            ))}

            {/* Auth Buttons */}
            <div className="flex items-center gap-5 xl:gap-6 ml-2 xl:ml-4 border-l pl-5 xl:pl-8 border-slate-200">
              <Link to="/login" className="transition-colors font-bold hover:text-black">LOGIN</Link>
              <Link to="/signup" className="transition-colors font-bold hover:text-[#065f46]">
                REGISTER
              </Link>
            </div>
          </div>

          {/* Mobile Menu Toggle */}
          <button
            className="lg:hidden p-2 transition-colors duration-300 text-slate-900 focus:outline-none"
            onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}
          >
            {isMobileMenuOpen ? <X size={28} /> : <Menu size={28} />}
          </button>
        </nav>

        {/* Mobile Menu Dropdown - Attached directly under navbar */}
        {isMobileMenuOpen && (
          <div className="absolute top-full left-0 w-full bg-white shadow-2xl z-[100] lg:hidden border-t border-gray-100 rounded-b-2xl overflow-hidden py-2">
            <div className="flex flex-col text-gray-800 font-medium uppercase tracking-wider text-[13px] divide-y divide-gray-100 max-w-7xl mx-auto">
              <a onClick={(e) => handleScrollTo(e, 'home')} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 hover:text-[#065f46] transition-colors cursor-pointer">
                <span>HOME</span>
                <ChevronRight size={16} className="text-gray-400" />
              </a>
              <Link to="/wedding/destinations" onClick={() => setIsMobileMenuOpen(false)} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 hover:text-[#065f46] transition-colors">
                <span>DESTINATION</span>
                <ChevronRight size={16} className="text-gray-400" />
              </Link>
              <a onClick={(e) => handleScrollTo(e, 'feature')} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 hover:text-[#065f46] transition-colors cursor-pointer">
                <span>SERVICES</span>
                <ChevronRight size={16} className="text-gray-400" />
              </a>
              <a onClick={(e) => handleScrollTo(e, 'about')} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 hover:text-[#065f46] transition-colors cursor-pointer">
                <span>ABOUT US</span>
                <ChevronRight size={16} className="text-gray-400" />
              </a>
              <a onClick={(e) => handleScrollTo(e, 'staff')} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 hover:text-[#065f46] transition-colors cursor-pointer">
                <span>OUR STAFF</span>
                <ChevronRight size={16} className="text-gray-400" />
              </a>
              {navSections.map((section) => (
                <Link key={section._id} to={sectionPath(section)} onClick={() => setIsMobileMenuOpen(false)} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 hover:text-[#065f46] transition-colors">
                  <span>{section.navLabel}</span>
                  <ChevronRight size={16} className="text-gray-400" />
                </Link>
              ))}
              <Link to="/login" onClick={() => setIsMobileMenuOpen(false)} className="px-6 py-3.5 flex items-center justify-between hover:bg-emerald-50/60 font-bold text-[#065f46] transition-colors">
                <span>LOGIN</span>
                <ChevronRight size={16} className="text-[#065f46]" />
              </Link>
              <div className="p-4 bg-gray-50/50">
                <Link to="/signup" onClick={() => setIsMobileMenuOpen(false)} className="block w-full py-3 bg-[#065f46] text-white hover:bg-[#04402f] font-bold text-center rounded-xl shadow-md transition-all uppercase tracking-wider text-xs">
                  REGISTER
                </Link>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
};

export default WebsiteHeader;
