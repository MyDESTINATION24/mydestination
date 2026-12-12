import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { CalendarClock, ChevronRight, Clock3, MapPin, ShieldCheck, User, ChevronLeft, ArrowLeft, Zap, AlertTriangle, RefreshCw, BatteryCharging } from 'lucide-react';
import BottomNavbar from '../components/BottomNavbar';
import { TrekArt } from '../components/CardArt';
import SkyTraffic from '../../../../components/common/SkyTraffic';
import HeaderGreeting from '../components/HeaderGreeting';
import { getClosestEVStations } from '../services/evStationService';
import { useAppGoogleMapsLoader, HAS_VALID_GOOGLE_MAPS_KEY } from '../../admin/utils/googleMaps';
import { GoogleMap, MarkerF } from '@react-google-maps/api';
import carIcon from '../../../assets/icons/car.png';
import bikeIcon from '../../../assets/icons/bike.png';
import autoIcon from '../../../assets/icons/auto.png';
import deliveryIcon from '../../../assets/icons/Delivery.png';
import busImg from '@/assets/3d images/AutoCab/bus.webp';
import taxiImg from '@/assets/3d images/AutoCab/taxi.webp';
import parcelImg from '@/assets/landing/parcel.webp';
import templeImg from '@/assets/3d images/AutoCab/temple.webp';
import helicopterImg from '@/assets/3d images/AutoCab/helicopter.png';
import evStationImg from '@/assets/3d images/AutoCab/ev_station.webp';
import poolingImg from '@/assets/3d images/AutoCab/pooling.webp';
import api from '../../../shared/api/axiosInstance';
import { buildAssetUrl } from '../../../shared/api/runtimeConfig';
import { useSettings } from '../../../shared/context/SettingsContext';
import { userService } from '../services/userService';
import { getLocalUserToken } from '../services/authService';
import {
  CURRENT_RIDE_UPDATED_EVENT,
  getCurrentRide,
  isActiveCurrentRide,
  saveCurrentRide,
  clearCurrentRide,
} from '../services/currentRideService';

const Motion = motion;

// Banners can target a screen size. Filtering the list (rather than swapping a
// src) is what makes a mobile creative genuinely absent on desktop.
const useIsDesktop = () => {
  const [isDesktop, setIsDesktop] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 768px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 768px)');
    const onChange = (event) => setIsDesktop(event.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  return isDesktop;
};
const ACTIVE_RIDE_SYNC_INTERVAL_MS = 12000;
const IDLE_RIDE_SYNC_INTERVAL_MS = 30000;
const DEFERRED_SECTION_DELAY_MS = 250;

const getCurrentRideIcon = (ride) => {
  const customIcon = String(
    ride?.vehicleIconUrl ||
    ride?.vehicle?.vehicleIconUrl ||
    ride?.vehicle?.icon ||
    ride?.driver?.vehicleIconUrl ||
    '',
  ).trim();

  if (customIcon) {
    return customIcon;
  }

  const serviceType = String(ride?.serviceType || ride?.type || '').toLowerCase();
  const iconType = String(ride?.vehicleIconType || ride?.driver?.vehicleIconType || ride?.driver?.vehicleType || '').toLowerCase();

  if (serviceType === 'parcel') {
    return deliveryIcon;
  }

  if (iconType.includes('bike')) {
    return bikeIcon;
  }

  if (iconType.includes('auto')) {
    return autoIcon;
  }

  return carIcon;
};

const unwrapApiPayload = (response) => response?.data?.data || response?.data || response;

const formatScheduledDateTime = (value) => {
  if (!value) {
    return 'Scheduled time pending';
  }

  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) {
    return 'Scheduled time pending';
  }

  return parsed.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const getScheduledCountdownLabel = (value, now = Date.now()) => {
  const parsed = value ? new Date(value) : null;
  const time = parsed?.getTime?.() || NaN;

  if (!Number.isFinite(time)) {
    return '';
  }

  const diffMs = time - now;
  if (diffMs <= 0) {
    return 'Pickup window is opening now';
  }

  const totalMinutes = Math.ceil(diffMs / 60000);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;

  if (days > 0) {
    return `Starts in ${days}d ${hours}h`;
  }

  if (hours > 0) {
    return `Starts in ${hours}h ${minutes}m`;
  }

  return `Starts in ${minutes}m`;
};

const resolveImageUrl = (img) => {
  if (!img) return '';
  return buildAssetUrl(img);
};

const normalizeRentalCurrentRideSnapshot = (ride = {}, previousRide = {}) => {
  if (!ride) {
    return null;
  }

  const assignedVehicle = ride.assignedVehicle || previousRide.assignedVehicle || {};
  const selectedPackage = ride.selectedPackage || previousRide.selectedPackage || null;
  const rideMetrics = ride.rideMetrics || previousRide.rideMetrics || {};
  const serviceLocation = ride.serviceLocation || previousRide.serviceLocation || null;
  const bookingReference = ride.bookingReference || previousRide.bookingReference || '';
  const vehicleName =
    assignedVehicle?.name ||
    ride.vehicleName ||
    previousRide.vehicleName ||
    previousRide?.vehicle?.name ||
    'Assigned Vehicle';
  const vehicleImage =
    assignedVehicle?.image ||
    ride.vehicleImage ||
    previousRide.vehicleImage ||
    previousRide?.vehicle?.image ||
    '';
  const vehicleCategory =
    assignedVehicle?.vehicleCategory ||
    ride.vehicleCategory ||
    previousRide.vehicleCategory ||
    previousRide?.driver?.vehicle ||
    'Rental';

  return {
    ...previousRide,
    ...ride,
    rideId: ride.id || ride.rideId || previousRide.rideId || '',
    bookingReference,
    fare: rideMetrics?.currentCharge ?? ride.fare ?? previousRide.fare ?? ride.payableNow ?? 0,
    totalCost: ride.totalCost ?? previousRide.totalCost ?? 0,
    advancePaid: ride.payableNow ?? ride.advancePaid ?? previousRide.advancePaid ?? 0,
    status: ride.status || previousRide.status || 'assigned',
    liveStatus: ride.status || ride.liveStatus || previousRide.liveStatus || 'assigned',
    serviceType: 'rental',
    vehicleName,
    vehicleImage,
    vehicleCategory,
    vehicle: {
      ...(previousRide.vehicle || {}),
      name: vehicleName,
      image: vehicleImage,
      vehicleIconUrl: vehicleImage,
    },
    driver: {
      ...(previousRide.driver || {}),
      name: vehicleName,
      vehicle: vehicleCategory,
      vehicleType: vehicleCategory,
      vehicleIconUrl: vehicleImage,
    },
    vehicleIconUrl: vehicleImage || previousRide.vehicleIconUrl || '',
    assignedAt: ride.assignedAt || previousRide.assignedAt || ride.createdAt || null,
    completionRequestedAt: ride.completionRequestedAt || previousRide.completionRequestedAt || null,
    hourlyRate: rideMetrics?.hourlyRate ?? ride.hourlyRate ?? previousRide.hourlyRate ?? 0,
    includedHours: rideMetrics?.includedHours ?? ride.includedHours ?? previousRide.includedHours ?? selectedPackage?.durationHours ?? 0,
    basePrice: rideMetrics?.basePrice ?? ride.basePrice ?? previousRide.basePrice ?? selectedPackage?.price ?? ride.totalCost ?? 0,
    extraHourRate: rideMetrics?.extraHourRate ?? ride.extraHourRate ?? previousRide.extraHourRate ?? selectedPackage?.extraHourPrice ?? 0,
    elapsedMinutes: rideMetrics?.elapsedMinutes ?? ride.elapsedMinutes ?? previousRide.elapsedMinutes ?? 0,
    remainingDue: rideMetrics?.remainingDue ?? ride.remainingDue ?? previousRide.remainingDue ?? 0,
    requestedHours: ride.requestedHours ?? previousRide.requestedHours ?? selectedPackage?.durationHours ?? 0,
    selectedPackage,
    paymentMethodLabel: ride.paymentMethodLabel || previousRide.paymentMethodLabel || '',
    serviceLocation,
    assignedVehicle,
    finalCharge: ride.finalCharge ?? previousRide.finalCharge ?? 0,
    finalElapsedMinutes: ride.finalElapsedMinutes ?? previousRide.finalElapsedMinutes ?? 0,
    updatedAt: ride.updatedAt || previousRide.updatedAt || Date.now(),
  };
};

const Home = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const isDesktop = useIsDesktop();
  const { settings } = useSettings();
  const appName = settings.general?.app_name || 'App';


  const [currentRide, setCurrentRide] = useState(() => {
    const ride = getCurrentRide();
    return isActiveCurrentRide(ride) ? ride : null;
  });
  const [clockNow, setClockNow] = useState(() => Date.now());
  const [endingRide, setEndingRide] = useState(false);
  const [showDeferredSections, setShowDeferredSections] = useState(false);
  const [banners, setBanners] = useState([]);
  const [bannersLoading, setBannersLoading] = useState(true);
  const [activeBannerIndex, setActiveBannerIndex] = useState(0);
  // 'all' shows everywhere; a mobile-only creative is genuinely absent on
  // desktop rather than being swapped out.
  const visibleBanners = banners.filter((banner) => {
    const device = String(banner?.device || 'all').toLowerCase();
    if (device === 'mobile') return !isDesktop;
    if (device === 'desktop') return isDesktop;
    return true;
  });
  // A device switch can leave the index past the end of the shorter list,
  // which renders an empty <img> and shows the placeholder behind it.
  const bannerIndex = visibleBanners.length ? activeBannerIndex % visibleBanners.length : 0;

  useEffect(() => {
    let cancelled = false;
    const fetchBanners = async () => {
      try {
        setBannersLoading(true);
        const response = await userService.getBanners();
        const payload = unwrapApiPayload(response);
        if (cancelled) return;
        if (payload?.success && Array.isArray(payload?.data?.results)) {
          setBanners(payload.data.results);
        } else if (Array.isArray(payload?.results)) {
          setBanners(payload.results);
        } else if (Array.isArray(payload?.data)) {
          setBanners(payload.data);
        } else if (Array.isArray(payload)) {
          setBanners(payload);
        }
      } catch (error) {
        console.error('Failed to fetch banners:', error);
      } finally {
        if (!cancelled) {
          setBannersLoading(false);
        }
      }
    };
    fetchBanners();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (visibleBanners.length <= 1) return undefined;
    const interval = setInterval(() => {
      setActiveBannerIndex((current) => (current + 1) % visibleBanners.length);
    }, 5000);
    return () => clearInterval(interval);
  }, [visibleBanners.length]);
  const routePrefix = location.pathname.startsWith('/taxi/user')
    ? '/taxi/user'
    : location.pathname.startsWith('/taxi')
      ? '/taxi'
      : '';
  const currentRideRef = useRef(currentRide);

  const persistCurrentRide = (ride) => {
    const normalizedRide = isActiveCurrentRide(ride) ? ride : null;
    setCurrentRide(normalizedRide);

    if (normalizedRide) {
      saveCurrentRide(normalizedRide);
    } else {
      clearCurrentRide();
    }
  };

  useEffect(() => {
    currentRideRef.current = currentRide;
  }, [currentRide]);

  const handleEndRide = async () => {
    if (!currentRide?.rideId) return;

    try {
      setEndingRide(true);
      const response = await userService.endRentalRide(currentRide.rideId);
      const payload = response?.data || null;
      const nextRideState = {
        ...currentRide,
        ...payload,
        rideId: payload?.id || currentRide.rideId,
        status: payload?.status || 'end_requested',
        liveStatus: payload?.status || 'end_requested',
      };
      persistCurrentRide(nextRideState);
      navigate(`${routePrefix}/rental/confirmed`, {
        state: nextRideState,
      });
    } catch (error) {
      console.error(error);
    } finally {
      setEndingRide(false);
    }
  };

  useEffect(() => {
    const token = getLocalUserToken();
    if (!token) {
      navigate('/taxi/user/login', { replace: true });
    }
  }, [navigate]);

  const shouldTickClock =
    String(currentRide?.serviceType || '').toLowerCase() === 'rental'
    || Number.isFinite(currentRide?.scheduledAt ? new Date(currentRide.scheduledAt).getTime() : NaN);

  useEffect(() => {
    if (!shouldTickClock) {
      return undefined;
    }

    const timer = window.setInterval(() => {
      setClockNow(Date.now());
    }, 1000);

    return () => window.clearInterval(timer);
  }, [shouldTickClock]);

  useEffect(() => {
    let cancelled = false;
    const scheduleDeferredSections = window.requestIdleCallback
      ? window.requestIdleCallback(() => {
        if (!cancelled) {
          setShowDeferredSections(true);
        }
      }, { timeout: DEFERRED_SECTION_DELAY_MS })
      : window.setTimeout(() => {
        if (!cancelled) {
          setShowDeferredSections(true);
        }
      }, DEFERRED_SECTION_DELAY_MS);

    return () => {
      cancelled = true;
      if (typeof scheduleDeferredSections === 'number') {
        window.clearTimeout(scheduleDeferredSections);
        return;
      }

      window.cancelIdleCallback?.(scheduleDeferredSections);
    };
  }, []);

  useEffect(() => {
    const refreshCurrentRide = () => {
      const ride = getCurrentRide();
      if (String(ride?.serviceType || '').toLowerCase() === 'rental') {
        const normalizedRentalRide = normalizeRentalCurrentRideSnapshot(ride, currentRideRef.current || {});
        setCurrentRide(isActiveCurrentRide(normalizedRentalRide) ? normalizedRentalRide : null);
        return;
      }
      setCurrentRide(isActiveCurrentRide(ride) ? ride : null);
    };

    refreshCurrentRide();
    window.addEventListener('storage', refreshCurrentRide);
    window.addEventListener(CURRENT_RIDE_UPDATED_EVENT, refreshCurrentRide);

    let cancelled = false;
    let syncTimer = null;
    let syncInFlight = false;

    const scheduleNextSync = () => {
      if (cancelled) {
        return;
      }

      const nextInterval = currentRideRef.current ? ACTIVE_RIDE_SYNC_INTERVAL_MS : IDLE_RIDE_SYNC_INTERVAL_MS;
      syncTimer = window.setTimeout(() => {
        syncCurrentRide();
      }, nextInterval);
    };

    const syncCurrentRide = async () => {
      if (cancelled || syncInFlight || document.visibilityState === 'hidden') {
        scheduleNextSync();
        return;
      }

      syncInFlight = true;
      try {
        let rideData = null;

        try {
          rideData = unwrapApiPayload(await api.get('/rides/active/me'));
        } catch (error) {
          const status = Number(error?.response?.status || 0);
          if (status !== 404) {
            throw error;
          }
        }

        if (rideData?._id || rideData?.rideId) {
          const normalizedRide = {
            rideId: rideData._id || rideData.rideId,
            pickup: rideData.pickupAddress || rideData.pickup,
            drop: rideData.dropAddress || rideData.drop,
            pickupCoords: rideData.pickupLocation?.coordinates || rideData.pickupCoords || null,
            dropCoords: rideData.dropLocation?.coordinates || rideData.dropCoords || null,
            fare: rideData.fare,
            baseFare: rideData.baseFare || rideData.fare || 0,
            status: rideData.status,
            liveStatus: rideData.liveStatus,
            serviceType: rideData.serviceType,
            scheduledAt: rideData.scheduledAt || null,
            acceptedAt: rideData.acceptedAt || null,
            arrivedAt: rideData.arrivedAt || null,
            estimatedDistanceMeters: rideData.estimatedDistanceMeters || 0,
            estimatedDurationMinutes: rideData.estimatedDurationMinutes || 0,
            paymentMethod: rideData.paymentMethod || 'Cash',
            pricingSnapshot: rideData.pricingSnapshot || null,
            otp: rideData.otp || '',
            driver: rideData.driverId || rideData.driver,
            vehicleIconUrl: rideData.vehicleIconUrl,
            vehicleIconType: rideData.vehicleIconType,
          };
          if (cancelled) return;
          persistCurrentRide(normalizedRide);
          currentRideRef.current = normalizedRide;
          return;
        }

        try {
          const rentalResponse = await userService.getActiveRentalBooking();
          const rentalRide = rentalResponse?.id ? rentalResponse : (rentalResponse?.data || null);

          if (rentalRide?.id) {
            const status = String(rentalRide.status || '').toLowerCase();
            const isTerminal = ['completed', 'cancelled', 'delivered'].includes(status);

            if (isTerminal) {
              if (cancelled) return;
              clearCurrentRide();
              currentRideRef.current = null;
              return;
            }

            if (cancelled) return;
            const previousRentalRide = currentRideRef.current && String(currentRideRef.current.serviceType || '').toLowerCase() === 'rental'
              ? currentRideRef.current
              : {};
            const nextRentalRide = normalizeRentalCurrentRideSnapshot({
              ...rentalRide,
              pickup: rentalRide.serviceLocation?.name || rentalRide.serviceLocation?.address || 'Rental pickup',
              drop: rentalRide.assignedVehicle?.name || rentalRide.vehicleName || 'Assigned vehicle',
            }, previousRentalRide);
            persistCurrentRide(nextRentalRide);
            currentRideRef.current = nextRentalRide;
            return;
          }
        } catch (error) {
          const status = Number(error?.response?.status || 0);
          if (status !== 404) {
            // Keep the previous card on transient failures, but don't block normal cleanup on 404/not found.
            return;
          }
        }

        if (cancelled) return;
        persistCurrentRide(null);
        currentRideRef.current = null;
      } finally {
        syncInFlight = false;
        scheduleNextSync();
      }
    };

    const handleWindowFocus = () => {
      if (document.visibilityState !== 'hidden') {
        syncCurrentRide();
      }
    };

    syncCurrentRide();
    window.addEventListener('focus', handleWindowFocus);
    document.addEventListener('visibilitychange', handleWindowFocus);

    return () => {
      cancelled = true;
      if (syncTimer) {
        window.clearTimeout(syncTimer);
      }
      window.removeEventListener('focus', handleWindowFocus);
      document.removeEventListener('visibilitychange', handleWindowFocus);
      window.removeEventListener('storage', refreshCurrentRide);
      window.removeEventListener(CURRENT_RIDE_UPDATED_EVENT, refreshCurrentRide);
    };
  }, []);

  const driverName = currentRide?.driver?.name || 'Captain';
  const serviceType = String(currentRide?.serviceType || currentRide?.type || 'ride').toLowerCase();
  const vehicleLabel = currentRide?.driver?.vehicle || currentRide?.driver?.vehicleType || (serviceType === 'parcel' ? 'Parcel' : serviceType === 'rental' ? 'Rental' : 'Taxi');
  const currentRideIcon = getCurrentRideIcon(currentRide);
  const trackingPath =
    serviceType === 'parcel'
      ? `${routePrefix}/parcel/tracking`
      : serviceType === 'rental'
        ? `${routePrefix}/rental/confirmed`
        : `${routePrefix}/ride/tracking`;
  const rideStage = String(currentRide?.liveStatus || currentRide?.status || 'accepted').toLowerCase();
  const hasAssignedDriver = Boolean(currentRide?.driver?._id || currentRide?.driver?.id || currentRide?.driver?.name);
  const scheduledTimestamp = currentRide?.scheduledAt ? new Date(currentRide.scheduledAt).getTime() : NaN;
  const isScheduledRide = Number.isFinite(scheduledTimestamp);
  const isScheduledUpcoming = isScheduledRide && scheduledTimestamp > clockNow;
  const isScheduledAcceptedRide = ['ride', 'intercity'].includes(serviceType) && isScheduledUpcoming && hasAssignedDriver && ['accepted', 'arriving'].includes(rideStage);
  const rideStageLabel =
    serviceType === 'rental'
      ? rideStage === 'end_requested'
        ? 'End ride review pending'
        : rideStage === 'assigned'
          ? 'Rental in progress'
          : 'Rental booking active'
      : rideStage === 'started'
        ? serviceType === 'parcel' ? 'Parcel in transit' : 'Ride in progress'
        : rideStage === 'arrived'
          ? serviceType === 'parcel' ? 'Parcel reached destination' : `${driverName} reached destination`
          : rideStage === 'arriving'
            ? serviceType === 'parcel' ? `${driverName} reached sender` : `${driverName} has arrived`
            : serviceType === 'parcel'
              ? 'Parcel booked'
              : 'Ride booked';
  const rideStageContextLabel = isScheduledAcceptedRide
    ? 'Driver assigned for your scheduled trip'
    : rideStageLabel;
  const scheduledDateLabel = formatScheduledDateTime(currentRide?.scheduledAt);
  const scheduledCountdown = getScheduledCountdownLabel(currentRide?.scheduledAt, clockNow);
  const rentalElapsedSeconds = serviceType === 'rental' && currentRide?.assignedAt
    ? String(currentRide?.status || '').toLowerCase() === 'end_requested' && Number(currentRide?.finalElapsedMinutes || 0) > 0
      ? Number(currentRide.finalElapsedMinutes || 0) * 60
      : Math.max(1, Math.floor((clockNow - new Date(currentRide.assignedAt).getTime()) / 1000))
    : Number(currentRide?.elapsedMinutes || 0) * 60;

  const computeRentalLiveCharge = (ride = {}, elapsedSeconds = 0) => {
    const basePrice = Math.max(
      Number(ride?.basePrice || 0),
      Number(ride?.selectedPackage?.price || 0),
      Number(ride?.advancePaid || 0),
      0,
    );
    const includedHours = Math.max(
      Number(ride?.includedHours || 0),
      Number(ride?.selectedPackage?.durationHours || 0),
      Number(ride?.requestedHours || 0) > 0 && Number(ride?.extraHourRate || 0) <= 0 ? Number(ride.requestedHours) : 0,
      1,
    );
    const extraHourRate = Math.max(
      Number(ride?.extraHourRate || 0),
      Number(ride?.selectedPackage?.extraHourPrice || 0),
      0,
    );
    const elapsedHours = Math.max(0, elapsedSeconds / 3600);
    const packageCharge = elapsedHours <= includedHours
      ? basePrice
      : basePrice + Math.ceil(Math.max(0, elapsedHours - includedHours)) * extraHourRate;

    return Math.max(Number(ride?.advancePaid || 0), packageCharge);
  };

  const rentalCurrentCharge = serviceType === 'rental'
    ? String(currentRide?.status || '').toLowerCase() === 'end_requested' && Number(currentRide?.finalCharge || 0) > 0
      ? Number(currentRide.finalCharge || 0)
      : computeRentalLiveCharge(currentRide, rentalElapsedSeconds)
    : Number(currentRide?.fare || 0);

  const formatRentalTime = (totalSeconds) => {
    const h = Math.floor(totalSeconds / 3600);
    const m = Math.floor((totalSeconds % 3600) / 60);
    const s = totalSeconds % 60;
    return `${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s`;
  };

  const rentalTimerLabel = serviceType === 'rental' ? formatRentalTime(rentalElapsedSeconds) : '';

  return (
    <div className="min-h-screen bg-[linear-gradient(180deg,#F8FAFC_0%,#F3F4F6_38%,#EEF2F7_100%)] pb-14
     w-full relative overflow-hidden font-sans no-scrollbar">
      <div className="absolute -top-16 right-[-40px] h-44 w-44 rounded-full bg-orange-100/60 blur-3xl pointer-events-none" />
      <div className="absolute top-52 left-[-60px] h-52 w-52 rounded-full bg-emerald-100/60 blur-3xl pointer-events-none" />
      <div className="absolute bottom-8 right-[-40px] h-40 w-40 rounded-full bg-blue-100/60 blur-3xl pointer-events-none" />

      {/* Scoped CSS for Driving Animation */}
      <style>{`
        @keyframes drive {
          0% { transform: translateX(-50px); }
          100% { transform: translateX(calc(100vw + 60px)); }
        }
      `}</style>

      <div className="relative z-10 pb-6">
        <HeaderGreeting />
        {/* Top Banner Skeleton / Carousel */}
        {bannersLoading ? (
          <div className="mt-3 w-full aspect-[2/1] sm:aspect-[5/2] md:aspect-[3/1] lg:aspect-[1000/260] rounded-[24px] lg:rounded-none bg-gradient-to-r from-gray-200 via-gray-100 to-gray-200 animate-pulse flex items-center justify-center md:mt-4 lg:mt-0">
            <div className="space-y-4 w-2/3 flex flex-col items-center">
              <div className="h-6 bg-gray-300/40 rounded-full w-1/2" />
              <div className="h-10 bg-gray-300/40 rounded-full w-3/4" />
              <div className="h-4 bg-gray-300/40 rounded-full w-1/3" />
            </div>
          </div>
        ) : visibleBanners.length > 0 ? (
          <div className="relative mt-3 w-full overflow-hidden rounded-[24px] aspect-[2/1] sm:aspect-[5/2] md:aspect-[3/1] lg:aspect-[1000/260] md:mt-4 lg:mt-0 lg:rounded-none">
            {/* Banner Slider */}
            <AnimatePresence mode="wait">
              <Motion.img
                key={activeBannerIndex}
                src={resolveImageUrl(visibleBanners[bannerIndex]?.image)}
                alt="Promo Banner"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.5 }}
                className="absolute inset-0 h-full w-full object-cover"
              />
            </AnimatePresence>

            {/* Navigation Dots if multiple */}
            {visibleBanners.length > 1 && (
              <div className="absolute bottom-4 left-0 right-0 flex justify-center gap-1.5 z-20">
                {visibleBanners.map((_, index) => (
                  <button
                    key={index}
                    onClick={() => setActiveBannerIndex(index)}
                    className={`h-2 rounded-full transition-all duration-300 ${index === bannerIndex ? 'w-6 bg-white' : 'w-2 bg-white/50'
                      }`}
                  />
                ))}
              </div>
            )}

            {/* Overlay Gradient for readability */}
            <div className="absolute inset-0 bg-gradient-to-t from-black/20 via-transparent to-transparent pointer-events-none" />
            <SkyTraffic
              craft={[
                { kind: 'plane', top: '12%', width: 84, opacity: 0.42, duration: 34, delay: 0, bob: 5 },
                { kind: 'heli',  top: '24%', width: 64, opacity: 0.34, duration: 28, delay: 11, bob: 6 },
              ]}
            />
          </div>
        ) : null}

        {/* Content Container */}
        <div className="px-6 md:px-10 lg:px-8 pt-4 pb-6 md:py-6 space-y-6 w-full lg:max-w-7xl lg:mx-auto">
          {/* Back to Services button */}

          {/* Active Scheduled Ride Alert */}
          {isScheduledAcceptedRide && (
            <motion.button
              type="button"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              whileTap={{ scale: 0.99 }}
              onClick={() => navigate(trackingPath, { state: currentRide })}
              className="block w-full overflow-hidden rounded-[32px] border border-emerald-100/50 bg-[linear-gradient(135deg,#ffffff_0%,#f0fdf4_100%)] p-6 text-left shadow-[0_24px_48px_rgba(16,185,129,0.12)]"
            >
              <div className="flex items-center justify-between">
                <div className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100/50 px-3 py-1 text-[9px] font-black uppercase tracking-[0.15em] text-emerald-700">
                  <ShieldCheck size={12} strokeWidth={3} />
                  Confirmed
                </div>
                <div className="flex items-center gap-1.5">
                  <div className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
                  <span className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Live Status</span>
                </div>
              </div>

              <div className="mt-5 flex items-end justify-between">
                <div className="min-w-0">
                  <h2 className="text-[32px] font-black tracking-tight text-slate-950 leading-none">
                    {scheduledCountdown}
                  </h2>
                  <p className="mt-2 text-[14px] font-bold text-slate-500">
                    {scheduledDateLabel}
                  </p>
                </div>
                <div className="relative mb-1">
                  <div className="absolute -inset-4 rounded-full bg-emerald-100/30 blur-xl animate-pulse" />
                  <div className="relative flex h-16 w-16 items-center justify-center rounded-2xl bg-emerald-700 shadow-2xl shadow-slate-950/40 border border-emerald-500">
                    <img src={currentRideIcon} alt="" className="h-10 w-10 object-contain" />
                  </div>
                </div>
              </div>

              <div className="mt-6 flex items-center justify-between rounded-2xl bg-white/60 p-3 shadow-sm border border-white">
                <div className="flex items-center gap-3 min-w-0">
                  <div className="h-10 w-10 shrink-0 rounded-full bg-emerald-50 flex items-center justify-center border border-emerald-100">
                    <User size={20} className="text-emerald-600" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none">Driver & Vehicle</p>
                    <p className="mt-1 truncate text-[13px] font-black text-slate-900">{driverName} • {vehicleLabel}</p>
                  </div>
                </div>
                <div className="text-right">
                  <p className="text-[10px] font-black uppercase tracking-widest text-slate-400 leading-none">Fare</p>
                  <p className="mt-1 text-[13px] font-black text-slate-900">₹{Number(currentRide?.fare || 0).toFixed(0)}</p>
                </div>
              </div>

              <div className="mt-4 flex items-center gap-3 rounded-2xl bg-emerald-700 px-4 py-3.5 text-white shadow-xl shadow-slate-950/20">
                <div className="min-w-0 flex-1">
                  <p className="text-[9px] font-black uppercase tracking-[0.2em] text-white/40">Trip Route</p>
                  <div className="mt-1 flex items-center gap-2 text-[12px] font-bold">
                    <span className="truncate max-w-[100px] text-white/90">{(currentRide?.pickup || 'Pickup').split(',')[0]}</span>
                    <ChevronRight size={12} className="text-white/30" />
                    <span className="truncate max-w-[100px] text-emerald-400">{(currentRide?.drop || 'Drop').split(',')[0]}</span>
                  </div>
                </div>
                <div className="h-8 w-8 shrink-0 rounded-full bg-white/10 flex items-center justify-center">
                  <ChevronRight size={18} strokeWidth={3} className="text-white" />
                </div>
              </div>
            </motion.button>
          )}

          {/* Active Rental Dashboard */}
          {serviceType === 'rental' && (
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="overflow-hidden rounded-[32px] border border-white/60 bg-white/50 p-5 shadow-[0_20px_40px_rgba(0,0,0,0.06)] backdrop-blur-2xl relative"
            >
              <div className="relative z-10 flex items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="h-20 w-24 flex items-center justify-center shrink-0">
                    <img src={currentRideIcon} alt="" className="h-full w-full object-contain scale-110" />
                  </div>
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-[0.22em] text-slate-400">
                      {rideStage === 'end_requested' ? 'Review Pending' : 'Live Rental'}
                    </p>
                    <h2 className="text-[24px] font-black tracking-tight text-slate-900 leading-none mt-1">
                      {rentalTimerLabel}
                    </h2>
                    <div className="flex items-center gap-1.5 mt-1.5">
                      <div className="h-1.5 w-1.5 rounded-full bg-orange-500 animate-pulse" />
                      <p className="text-[12px] font-black text-slate-900">
                        {currentRide.vehicle?.name || 'Assigned Vehicle'}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="text-right space-y-2.5">
                  <div>
                    <p className="text-[10px] font-black uppercase tracking-widest text-emerald-600">Current Fare</p>
                    <p className="text-[18px] font-black text-slate-900 tracking-tight">Rs {rentalCurrentCharge.toFixed(0)}</p>
                  </div>
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleEndRide();
                    }}
                    disabled={endingRide || rideStage === 'end_requested'}
                    className="bg-emerald-600 text-white text-[11px] font-black uppercase tracking-widest px-4 py-2.5 rounded-xl shadow-[0_8px_16px_rgba(15,23,42,0.2)] active:scale-95 disabled:opacity-50 disabled:grayscale transition-all"
                  >
                    {endingRide ? 'Ending...' : rideStage === 'end_requested' ? 'Pending' : 'End Ride'}
                  </button>
                </div>
              </div>

              <div className="absolute -right-6 -bottom-6 h-24 w-24 rounded-full bg-orange-100/40 blur-3xl pointer-events-none" />
              <div className="absolute -left-6 -top-6 h-24 w-24 rounded-full bg-emerald-100/40 blur-3xl pointer-events-none" />
            </motion.div>
          )}

          {/* Travel Options Section */}
          <div className="space-y-4">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">Travel Services</p>
              <h3 className="text-2xl font-extrabold text-slate-900 mt-1">Book your travel</h3>
            </div>

            {/* Grid of Ride, Pooling, Bus, Delivery, Char Dham, Helicopter, and EV Stations Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-4 gap-4 lg:gap-6">
              {/* Ride Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/ride/select-location')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Discount Badge */}
                  <div className="bg-emerald-50 text-emerald-600 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-emerald-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1 h-1 rounded-full bg-emerald-500 animate-pulse" />
                    Upto 20% Off
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Get a ride in minutes</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-blue-600 transition-colors">
                      Ride <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D Taxi Image */}
                <img
                  src={taxiImg}
                  alt="Ride"
                  className="absolute bottom-2 -right-4 w-22 h-22 lg:w-32 lg:h-32 object-contain pointer-events-none drop-shadow-sm group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>

              {/* Pooling Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/pooling')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Badge */}
                  <div className="bg-amber-50 text-amber-600 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-amber-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1 h-1 rounded-full bg-amber-500 animate-pulse" />
                    Share & Save
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Ride together, pay less</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-amber-600 transition-colors">
                      Pooling <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D Pooling Image */}
                <img
                  src={poolingImg}
                  alt="Pooling"
                  className="mix-blend-multiply absolute bottom-2 -right-4 w-22 h-22 lg:w-32 lg:h-32 object-contain pointer-events-none group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>

              {/* Bus Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/bus')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Discount Badge */}
                  <div className="bg-emerald-50 text-emerald-600 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-emerald-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Upto 25% Off
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Save big on</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-blue-600 transition-colors">
                      Bus <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D Bus Image */}
                <img
                  src={busImg}
                  alt="Bus"
                  className="absolute bottom-3 -right-6 w-26 h-18 lg:w-36 lg:h-24 object-contain pointer-events-none drop-shadow-sm group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>

              {/* Delivery Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/parcel/type')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Discount Badge */}
                  <div className="bg-emerald-50 text-emerald-600 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-emerald-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Upto 15% Off
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Send packages instantly</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-blue-600 transition-colors">
                      Delivery <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D Delivery Image */}
                <img
                  src={parcelImg}
                  alt="Delivery"
                  className="mix-blend-multiply absolute bottom-2 -right-4 w-22 h-22 lg:w-32 lg:h-32 object-contain pointer-events-none group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>

              {/* Char Dham Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/tours?category=yatra')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Discount Badge */}
                  <div className="bg-emerald-50 text-emerald-600 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-emerald-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Pilgrim Special
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Pilgrim Tours</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-blue-600 transition-colors">
                      Char Dham <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D Temple Image */}
                <img
                  src={templeImg}
                  alt="Char Dham"
                  className="absolute bottom-2 -right-4 w-22 h-22 lg:w-32 lg:h-32 object-contain pointer-events-none drop-shadow-sm group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>

              {/* Trekking Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/tours?category=trek')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  <div className="bg-indigo-50 text-indigo-600 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-indigo-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                    Guided Groups
                  </div>

                  <div className="mt-2">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Himalayan Trails</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-indigo-600 transition-colors">
                      Trekking <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                <TrekArt className="absolute bottom-1 -right-3 w-24 h-24 lg:w-32 lg:h-32 pointer-events-none drop-shadow-sm group-hover:scale-105 transition-transform duration-500" />
              </motion.div>

              {/* Helicopter Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/airways')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Discount Badge */}
                  <div className="bg-emerald-50 text-emerald-600 rounded-full px-2.5 py-1 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-emerald-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Upto 10% Off
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2 text-left">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Elite spiritual travel</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-blue-600 transition-colors">
                      Helicopter <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D Helicopter Image */}
                <img
                  src={helicopterImg}
                  alt="Helicopter"
                  className="absolute bottom-2 -right-4 w-22 h-22 lg:w-32 lg:h-32 object-contain pointer-events-none drop-shadow-sm group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>

              {/* EV Stations Card */}
              <motion.div
                whileHover={{ y: -3, scale: 1.01 }}
                whileTap={{ scale: 0.98 }}
                onClick={() => navigate('/taxi/user/ev-stations')}
                className="bg-white border border-slate-100 shadow-[0_12px_24px_rgba(15,23,42,0.03)] rounded-[28px] p-4 relative overflow-hidden h-40 flex flex-col justify-between hover:shadow-md transition-all cursor-pointer group"
              >
                <div className="flex flex-col justify-between h-full z-10 w-[62%]">
                  {/* Clean Energy Badge */}
                  <div className="bg-blue-50 text-blue-600 rounded-full px-2 py-0.5 text-[10px] font-semibold tracking-tight inline-flex items-center gap-1 border border-blue-100/50 self-start shadow-3xs whitespace-nowrap">
                    <span className="w-1.5 h-1.5 rounded-full bg-blue-500 animate-pulse" />
                    Clean Energy
                  </div>

                  {/* Subtitle & Title */}
                  <div className="mt-2 text-left">
                    <p className="text-[11px] font-medium text-slate-400 leading-tight">Find nearest charging point</p>
                    <h4 className="text-sm sm:text-base font-bold text-slate-900 mt-1 flex items-center group-hover:text-blue-600 transition-colors">
                      EV Stations <ChevronRight size={14} className="ml-0.5 text-slate-400 group-hover:translate-x-0.5 transition-transform" strokeWidth={3} />
                    </h4>
                  </div>
                </div>

                {/* 3D EV Charging Station Image */}
                <img
                  src={evStationImg}
                  alt="EV Stations"
                  className="absolute bottom-2 -right-4 w-22 h-22 lg:w-32 lg:h-32 object-contain pointer-events-none drop-shadow-sm group-hover:scale-105 transition-transform duration-500"
                />
              </motion.div>
            </div>
          </div>
        </div>

        {/* Footer section with Partner logos & City Silhouette */}
        <div className="relative w-full pt-1 pb-0 overflow-hidden">

          {/* City skyline illustration */}
          <div className="relative w-full h-24 mt-1 pointer-events-none select-none">
            <svg
              className="absolute bottom-0 inset-x-0 w-full h-full text-slate-200/50"
              viewBox="0 0 500 100"
              preserveAspectRatio="none"
              fill="currentColor"
            >
              <path d="M0,100 L0,80 L15,80 L15,75 L20,75 L20,80 L35,80 L35,65 L55,65 L55,80 L65,80 L65,55 L85,55 L85,80 L95,80 L95,70 L115,70 L115,80 L130,80 L130,50 L155,50 L155,80 L170,80 L170,72 L190,72 L190,80 L205,80 L205,60 L230,60 L230,80 L240,80 L240,55 L260,55 L260,80 L275,80 L275,68 L295,68 L295,80 L310,80 L310,50 L335,50 L335,80 L345,80 L345,75 L365,75 L365,80 L380,80 L380,62 L405,62 L405,80 L420,80 L420,58 L440,58 L440,80 L455,80 L455,70 L475,70 L475,80 L500,80 L500,100 Z" />
              <rect x="0" y="96" width="500" height="4" fill="#E2E8F0" />
            </svg>

            {/* Driving animated bus */}
            <div
              className="absolute bottom-1 h-5 w-10 z-10"
              style={{
                animation: 'drive 20s linear infinite',
              }}
            >
              <svg className="w-full h-full text-yellow-400 drop-shadow-xs opacity-80" viewBox="0 0 24 12" fill="currentColor">
                <path d="M2,10 L2,4 C2,2.5 3,2 5,2 L19,2 C21,2 22,2.5 22,4 L22,10 Z" />
                <circle cx="6" cy="10" r="1.5" fill="#475569" />
                <circle cx="18" cy="10" r="1.5" fill="#475569" />
                <rect x="4" y="4" width="3" height="2" fill="#FFFFFF" rx="0.5" />
                <rect x="8" y="4" width="3" height="2" fill="#FFFFFF" rx="0.5" />
                <rect x="12" y="4" width="3" height="2" fill="#FFFFFF" rx="0.5" />
                <rect x="16" y="4" width="3" height="2" fill="#FFFFFF" rx="0.5" />
              </svg>
            </div>
          </div>
        </div>
      </div>

      <AnimatePresence>
        {currentRide && (
          <Motion.button
            type="button"
            initial={{ y: 24, opacity: 0, scale: 0.96 }}
            animate={{ y: 0, opacity: 1, scale: 1 }}
            exit={{ y: 18, opacity: 0, scale: 0.96 }}
            whileTap={{ scale: 0.98 }}
            onClick={() => navigate(trackingPath, { state: currentRide })}
            className="fixed bottom-24 left-4 right-4 z-[60] mx-auto flex max-w-3xl items-center gap-3 rounded-[20px] border border-white/80 bg-white/95 px-4 py-3 text-left shadow-[0_12px_34px_rgba(15,23,42,0.16)] backdrop-blur-xl"
          >
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-[14px] bg-emerald-600 shadow-lg">
              <img src={currentRideIcon} alt={vehicleLabel} className="h-8 w-8 object-contain" draggable={false} />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
                <p className="text-[9px] font-black uppercase tracking-[0.22em] text-orange-600">
                  {isScheduledAcceptedRide
                    ? 'Scheduled ride ready'
                    : serviceType === 'parcel'
                      ? 'Parcel in progress'
                      : serviceType === 'rental'
                        ? (rideStage === 'end_requested' ? 'Rental end review' : 'Rental in progress')
                        : 'Current Ride'}
                </p>
              </div>
              <p className="mt-0.5 truncate text-[14px] font-black leading-tight text-slate-900">
                {rideStageContextLabel}
              </p>
              {isScheduledAcceptedRide ? (
                <div className="mt-1 flex items-center gap-2 text-[10px] font-black text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">
                    <CalendarClock size={11} />
                    {scheduledDateLabel}
                  </span>
                  {scheduledCountdown ? (
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                      {scheduledCountdown}
                    </span>
                  ) : null}
                </div>
              ) : null}
              <div className="mt-1 flex min-w-0 items-center gap-1.5 text-[10px] font-bold text-slate-500">
                <MapPin size={12} className="shrink-0 text-emerald-500" strokeWidth={2.5} />
                <span className="truncate">{currentRide.pickup || 'Pickup location'}</span>
              </div>
              <div className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[10px] font-bold text-slate-500">
                <MapPin size={12} className="shrink-0 text-orange-500" strokeWidth={2.5} />
                <span className="truncate">{currentRide.drop || 'Drop location'}</span>
              </div>
              {serviceType === 'rental' ? (
                <div className="mt-1 flex items-center gap-2 text-[10px] font-black text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-1">
                    <Clock3 size={11} className="text-slate-500" />
                    {rentalTimerLabel}
                  </span>
                  <span className="rounded-full bg-emerald-50 px-2 py-1 text-emerald-700">
                    Live charge Rs {rentalCurrentCharge.toFixed(0)}
                  </span>
                </div>
              ) : isScheduledAcceptedRide ? (
                <div className="mt-1 flex items-center gap-2 text-[10px] font-black text-slate-600">
                  <span className="inline-flex items-center gap-1 rounded-full bg-sky-50 px-2 py-1 text-sky-700">
                    <User size={11} />
                    {driverName}
                  </span>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-slate-700">
                    Live tracking unlocks soon
                  </span>
                </div>
              ) : null}
            </div>
            <div className="shrink-0 text-right flex flex-col items-end gap-1">
              <p className="text-[11px] font-black text-slate-900 px-2 py-0.5 rounded-lg bg-slate-100">
                Rs {Number(serviceType === 'rental' ? rentalCurrentCharge : currentRide.fare || 0).toFixed(0)}
              </p>
              <div className="mt-1 inline-flex h-8 w-8 items-center justify-center rounded-[12px] bg-emerald-600 text-white shadow-md">
                <ChevronRight size={18} strokeWidth={3} />
              </div>
            </div>
          </Motion.button>
        )}
      </AnimatePresence>

      <BottomNavbar />
    </div>
  );
};

export default Home;
