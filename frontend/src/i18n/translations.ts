/**
 * Bilingual UI strings (English default + Vietnamese option) for the CLMS web app.
 */

export type Locale = 'en' | 'vi';

export interface TranslationCatalog {
  common: {
    brandName: string;
    brandTagline: string;
    signIn: string;
    signUp: string;
    getStarted: string;
    openDashboard: string;
    signOut: string;
    save: string;
    cancel: string;
    delete: string;
    close: string;
    loading: string;
    retry: string;
    copy: string;
    copied: string;
    yes: string;
    no: string;
    backToHome: string;
    noData: string;
    logoCreditLabel: string;
    logoCreditNotice: string;
    contactLabel: string;
  };
  nav: {
    overview: string;
    liveTracking: string;
    safeZones: string;
    alerts: string;
    security: string;
    monitoring: string;
    history: string;
    family: string;
    settings: string;
    familyWorkspace: string;
  };
  landing: {
    heroTitle: string;
    heroSubtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    modeMap: string;
    modeZones: string;
    modeAlerts: string;
    quickMapTitle: string;
    quickMapLink: string;
    quickZonesTitle: string;
    quickZonesLink: string;
    quickSosTitle: string;
    quickSosLink: string;
    sectionZonesTitle: string;
    sectionZonesDesc: string;
    sectionZonesLink: string;
    sectionAlertsTitle: string;
    sectionAlertsDesc: string;
    sectionAlertsLink: string;
    sectionHistoryTitle: string;
    sectionHistoryDesc: string;
    sectionHistoryLink: string;
    sectionPrivacyTitle: string;
    sectionPrivacyDesc: string;
    sectionPrivacyLink: string;
    bottomCtaTitle: string;
    bottomCtaSubtitle: string;
    footerBrand: string;
  };
  auth: {
    loginTitle: string;
    loginSubtitle: string;
    registerTitle: string;
    registerSubtitle: string;
    username: string;
    password: string;
    confirmPassword: string;
    fullName: string;
    email: string;
    phoneNumber: string;
    loginSubmit: string;
    loginBusy: string;
    registerSubmit: string;
    registerBusy: string;
    noAccount: string;
    haveAccount: string;
    passwordMismatch: string;
    footerNote: string;
  };
  monitoring: {
    title: string;
    subtitle: string;
    manageZones: string;
    noChildrenTitle: string;
    noChildrenDesc: string;
    addFirstChild: string;
    statusLiveInside: string;
    statusOutside: string;
    statusSignalLost: string;
    statusUncertain: string;
    statusNoData: string;
    wsConnected: string;
    wsReconnecting: string;
    wsDisconnected: string;
    staleWarningTitle: string;
    staleWarningDesc: string;
    livePosition: string;
    recenter: string;
    toggleGrid: string;
    toggleStreet: string;
    searchPlaceholder: string;
    myLocation: string;
    locating: string;
    yourLocation: string;
    noResults: string;
    searchFailed: string;
    geoDenied: string;
    geoUnavailable: string;
    geoUnsupported: string;
    telemetryPanel: string;
    zoneStatusPanel: string;
    accuracy: string;
    speed: string;
    altitude: string;
    activity: string;
    battery: string;
    network: string;
    lastGpsFix: string;
    recentAlerts: string;
    viewAllAlerts: string;
  };
  zones: {
    title: string;
    subtitle: string;
    circleType: string;
    polygonType: string;
    zoneName: string;
    radiusMeters: string;
    centerCoords: string;
    polygonVertices: string;
    saveZone: string;
    deactivateZone: string;
    fitZone: string;
    auditHistory: string;
    restoreVersion: string;
    mfaTitle: string;
    mfaDesc: string;
    mfaCodeLabel: string;
    mfaVerifyBtn: string;
  };
  alerts: {
    title: string;
    subtitle: string;
    all: string;
    open: string;
    acknowledged: string;
    resolved: string;
    acknowledge: string;
    resolve: string;
    viewOnMap: string;
    empty: string;
  };
  history: {
    title: string;
    subtitle: string;
    last1h: string;
    last24h: string;
    last7d: string;
    play: string;
    pause: string;
    pointsCount: string;
    noPoints: string;
  };
  family: {
    title: string;
    subtitle: string;
    tabChildren: string;
    tabDevices: string;
    tabAccess: string;
    tabContacts: string;
    inviteParent: string;
    addContact: string;
    childrenMobileHint: string;
    noChildrenYet: string;
    editChild: string;
    pendingInvitations: string;
    acceptInvitation: string;
    devicesWorkflowTitle: string;
    devicesStep1: string;
    devicesStep2: string;
    devicesStep3: string;
    registeredDevicesTitle: string;
    filterAll: string;
    filterUnassigned: string;
    filterLinked: string;
    refreshDevices: string;
    unassignedBadge: string;
    linkedToPrefix: string;
    selectChildPlaceholder: string;
    linkDeviceBtn: string;
    saveLinkBtn: string;
    renameDevice: string;
    revokeDevice: string;
    noRegisteredDevices: string;
  };
  settings: {
    title: string;
    subtitle: string;
    profileTitle: string;
    passwordTitle: string;
    mfaTitle: string;
    healthTitle: string;
    serviceStatus: string;
    operational: string;
    unavailable: string;
    liveChannel: string;
    linkedFamily: string;
    accountStatus: string;
    memberSince: string;
    lastSynced: string;
    devDiagnostics: string;
    enrollTotp: string;
    activateTotp: string;
    revokeTotp: string;
  };
}

export const translations: Record<Locale, TranslationCatalog> = {
  en: {
    common: {
      brandName: 'CLMS',
      brandTagline: 'Child Safety & Monitoring',
      signIn: 'Sign in',
      signUp: 'Create account',
      getStarted: 'Get started',
      openDashboard: 'Open portal',
      signOut: 'Sign out',
      save: 'Save changes',
      cancel: 'Cancel',
      delete: 'Delete',
      close: 'Close',
      loading: 'Loading...',
      retry: 'Retry',
      copy: 'Copy',
      copied: 'Copied',
      yes: 'Yes',
      no: 'No',
      backToHome: 'Home',
      noData: 'No data available',
      logoCreditLabel: 'HCMUT Brand Identity',
      logoCreditNotice:
        'HCMUT emblem and wordmark are registered trademarks belonging to Ho Chi Minh City University of Technology (VNU-HCM), used with educational attribution.',
      contactLabel: 'For project inquiries & information:',
    },
    nav: {
      overview: 'Overview',
      liveTracking: 'Live Tracking',
      safeZones: 'Safe Zones',
      alerts: 'Alerts',
      security: 'Privacy & Security',
      monitoring: 'Live Monitoring',
      history: 'Location History',
      family: 'Family & Devices',
      settings: 'Account & Security',
      familyWorkspace: 'Parent Portal',
    },
    landing: {
      heroTitle: 'Real-time safety visibility for every school day.',
      heroSubtitle:
        'Connect your child’s mobile device to an interactive parent map with customizable safe zones, signal-loss awareness, and instant emergency alerts.',
      ctaPrimary: 'Get started',
      ctaSecondary: 'Sign in',
      modeMap: 'Live Map',
      modeZones: 'Safe Zones',
      modeAlerts: 'Priority Alerts',
      quickMapTitle: 'Follow live movement with clarity',
      quickMapLink: 'Explore live tracking',
      quickZonesTitle: 'Shape boundaries around school & home',
      quickZonesLink: 'See safe zones',
      quickSosTitle: 'Receive SOS alerts without delay',
      quickSosLink: 'Learn about alerts',
      sectionZonesTitle: 'Flexible safe zones that fit real places',
      sectionZonesDesc:
        'Draw a circular radius around home or trace a four-point boundary around a school campus. Every position check is cross-verified across three independent boundary calculations, with full change history and one-click version restore.',
      sectionZonesLink: 'Configure safe zones',
      sectionAlertsTitle: 'Instant awareness when something needs attention',
      sectionAlertsDesc:
        'If your child exits a boundary, triggers an SOS alert, or loses device connectivity for more than 10 seconds, authorized parents are notified immediately over a live connection.',
      sectionAlertsLink: 'Open alerts center',
      sectionHistoryTitle: 'Review daily routes and timestamps',
      sectionHistoryDesc:
        'Replay recorded locations across the last hour, day, or week on an interactive map alongside GPS accuracy, speed, and battery context.',
      sectionHistoryLink: 'View location history',
      sectionPrivacyTitle: 'Built with family privacy and two-step verification',
      sectionPrivacyDesc:
        'Manage who can view or edit each child’s profile with Guardian and Viewer roles, prioritize emergency contacts, and protect your account with an authenticator app.',
      sectionPrivacyLink: 'Manage family & security',
      bottomCtaTitle: 'Ready to set up your family workspace?',
      bottomCtaSubtitle:
        'Create a parent account in under a minute and pair your child’s device.',
      footerBrand: "CLMS — Children's Location Monitoring System",
    },
    auth: {
      loginTitle: 'Sign in to CLMS',
      loginSubtitle: 'Use your parent account to access the monitoring portal.',
      registerTitle: 'Create your parent account',
      registerSubtitle:
        'Set up your family workspace, then sign in on your child’s mobile app to register their profile and device.',
      username: 'Username',
      password: 'Password',
      confirmPassword: 'Confirm password',
      fullName: 'Full name',
      email: 'Email (optional)',
      phoneNumber: 'Phone number (optional)',
      loginSubmit: 'Sign in',
      loginBusy: 'Signing in...',
      registerSubmit: 'Create account',
      registerBusy: 'Creating account...',
      noAccount: 'New to CLMS?',
      haveAccount: 'Already have an account?',
      passwordMismatch: 'Passwords do not match.',
      footerNote: "CLMS — Children's Location Monitoring System",
    },
    monitoring: {
      title: 'Live Monitoring',
      subtitle: 'Live map position, safe-zone verification, and device status.',
      manageZones: 'Configure safe zone',
      noChildrenTitle: 'No children added yet',
      noChildrenDesc:
        'Sign in to the CLMS mobile app on your child’s device with this parent account to register their profile and begin live monitoring.',
      addFirstChild: 'Go to Family & Devices',
      statusLiveInside: 'Safe · Inside zone',
      statusOutside: 'Alert · Outside zone',
      statusSignalLost: 'Signal paused (>10s)',
      statusUncertain: 'Location unconfirmed',
      statusNoData: 'Waiting for first location',
      wsConnected: 'Live connection',
      wsReconnecting: 'Reconnecting...',
      wsDisconnected: 'Offline',
      staleWarningTitle: 'Live signal paused',
      staleWarningDesc:
        'No new valid GPS update has arrived in over 10 seconds. Showing the last confirmed position.',
      livePosition: 'Live Map',
      recenter: 'Recenter',
      toggleGrid: 'Grid view',
      toggleStreet: 'Street map',
      searchPlaceholder: 'Search address, school, or coordinates',
      myLocation: 'My location',
      locating: 'Locating...',
      yourLocation: 'Your location',
      noResults: 'No matching places found',
      searchFailed: 'Unable to search places right now',
      geoDenied: 'Location permission was denied by the browser',
      geoUnavailable: 'Unable to determine your current location',
      geoUnsupported: 'Browser location is not supported here',
      telemetryPanel: 'Device Telemetry',
      zoneStatusPanel: 'Safe Zone Verification',
      accuracy: 'GPS accuracy',
      speed: 'Speed',
      altitude: 'Altitude',
      activity: 'Activity',
      battery: 'Battery',
      network: 'Network',
      lastGpsFix: 'Last GPS update',
      recentAlerts: 'Recent Alerts',
      viewAllAlerts: 'View all alerts',
    },
    zones: {
      title: 'Safe Zones & History',
      subtitle: 'Define circular or four-point boundaries with full revision history.',
      circleType: 'Circle (Point & Radius)',
      polygonType: '4-Point Boundary',
      zoneName: 'Zone name',
      radiusMeters: 'Radius (meters)',
      centerCoords: 'Center coordinates',
      polygonVertices: 'Four boundary corners (A to D)',
      saveZone: 'Save & activate zone',
      deactivateZone: 'Turn off active zone',
      fitZone: 'Fit zone',
      auditHistory: 'Change History',
      restoreVersion: 'Restore version',
      mfaTitle: 'Two-step verification',
      mfaDesc: 'Enter the 6-digit code from your authenticator app to confirm this change.',
      mfaCodeLabel: '6-digit verification code',
      mfaVerifyBtn: 'Verify and continue',
    },
    alerts: {
      title: 'Alerts Center',
      subtitle: 'Track SOS emergencies, boundary exits, offline notices, and GPS warnings.',
      all: 'All',
      open: 'Open',
      acknowledged: 'Acknowledged',
      resolved: 'Resolved',
      acknowledge: 'Acknowledge',
      resolve: 'Mark resolved',
      viewOnMap: 'View on map',
      empty: 'No alerts match the current filters.',
    },
    history: {
      title: 'Location History',
      subtitle: 'Review and replay recorded routes on the map.',
      last1h: 'Last 1 hour',
      last24h: 'Last 24 hours',
      last7d: 'Last 7 days',
      play: 'Play route',
      pause: 'Pause',
      pointsCount: 'points',
      noPoints: 'No location points recorded during this period.',
    },
    family: {
      title: 'Family, Devices & Contacts',
      subtitle: 'Manage child profiles, device pairing tokens, co-guardians, and emergency contacts.',
      tabChildren: 'Children & Invitations',
      tabDevices: 'Devices & Pairing',
      tabAccess: 'Co-Guardians',
      tabContacts: 'Emergency Contacts',
      inviteParent: 'Invite parent',
      addContact: 'Add contact',
      childrenMobileHint:
        'Child profiles and tracking devices are created when you sign in with this parent account on your child’s mobile app.',
      noChildrenYet:
        'No children registered yet. Sign in on the CLMS mobile app with this parent account and confirm child-device registration.',
      editChild: 'Edit',
      pendingInvitations: 'Pending invitations',
      acceptInvitation: 'Accept access',
      devicesWorkflowTitle: 'How child & device registration works',
      devicesStep1:
        'Sign in to the CLMS mobile app on your child’s phone using this same parent account.',
      devicesStep2:
        'Enter your child’s details and confirm device registration in the mobile app popup.',
      devicesStep3:
        'The child profile and tracking device appear here automatically — rename, reassign, or revoke anytime.',
      registeredDevicesTitle: 'Registered Devices',
      filterAll: 'All',
      filterUnassigned: 'Unassigned',
      filterLinked: 'Linked',
      refreshDevices: 'Refresh',
      unassignedBadge: 'Unassigned',
      linkedToPrefix: 'Linked',
      selectChildPlaceholder: '-- Unassigned --',
      linkDeviceBtn: 'Link child',
      saveLinkBtn: 'Save link',
      renameDevice: 'Rename',
      revokeDevice: 'Revoke',
      noRegisteredDevices:
        'No devices registered yet. Sign in with this parent account on your child’s device to register one.',
    },
    settings: {
      title: 'Account & Security Settings',
      subtitle: 'Update your parent profile, password, two-step verification, and account status.',
      profileTitle: 'Parent Profile',
      passwordTitle: 'Change Password',
      mfaTitle: 'Two-Step Verification (TOTP)',
      healthTitle: 'Account & Service Status',
      serviceStatus: 'Monitoring service',
      operational: 'All systems operational',
      unavailable: 'Service temporarily unavailable',
      liveChannel: 'Live alert channel',
      linkedFamily: 'Linked family',
      accountStatus: 'Account status',
      memberSince: 'Member since',
      lastSynced: 'Last synced',
      devDiagnostics: 'Diagnostics (development mode only)',
      enrollTotp: 'Set up authenticator app',
      activateTotp: 'Activate verification',
      revokeTotp: 'Remove authenticator',
    },
  },
  vi: {
    common: {
      brandName: 'CLMS',
      brandTagline: 'Giám sát an toàn cho trẻ',
      signIn: 'Đăng nhập',
      signUp: 'Tạo tài khoản',
      getStarted: 'Bắt đầu ngay',
      openDashboard: 'Mở cổng quản lý',
      signOut: 'Đăng xuất',
      save: 'Lưu thay đổi',
      cancel: 'Hủy',
      delete: 'Xóa',
      close: 'Đóng',
      loading: 'Đang tải...',
      retry: 'Thử lại',
      copy: 'Sao chép',
      copied: 'Đã chép',
      yes: 'Có',
      no: 'Không',
      backToHome: 'Trang chủ',
      noData: 'Chưa có dữ liệu',
      logoCreditLabel: 'Bộ nhận diện thương hiệu HCMUT',
      logoCreditNotice:
        'Biểu trưng và logo chữ HCMUT thuộc bản quyền và nhãn hiệu đã đăng ký của Trường Đại học Bách khoa – ĐHQG TP.HCM, sử dụng cho mục đích học thuật.',
      contactLabel: 'Mọi thông tin & liên hệ về dự án:',
    },
    nav: {
      overview: 'Tổng quan',
      liveTracking: 'Theo dõi trực tiếp',
      safeZones: 'Vùng an toàn',
      alerts: 'Cảnh báo',
      security: 'Quyền riêng tư',
      monitoring: 'Theo dõi trực tiếp',
      history: 'Lịch sử di chuyển',
      family: 'Gia đình & Thiết bị',
      settings: 'Tài khoản & Bảo mật',
      familyWorkspace: 'Cổng phụ huynh',
    },
    landing: {
      heroTitle: 'Theo dõi an toàn cho trẻ theo thời gian thực.',
      heroSubtitle:
        'Kết nối thiết bị di động của trẻ với bản đồ trực quan dành cho phụ huynh, hỗ trợ vùng an toàn linh hoạt, cảnh báo mất tín hiệu và nút SOS khẩn cấp.',
      ctaPrimary: 'Bắt đầu ngay',
      ctaSecondary: 'Đăng nhập',
      modeMap: 'Bản đồ trực tiếp',
      modeZones: 'Vùng an toàn',
      modeAlerts: 'Cảnh báo khẩn',
      quickMapTitle: 'Theo dõi vị trí rõ ràng từng khoảnh khắc',
      quickMapLink: 'Xem theo dõi trực tiếp',
      quickZonesTitle: 'Thiết lập vùng quanh nhà và trường học',
      quickZonesLink: 'Tìm hiểu vùng an toàn',
      quickSosTitle: 'Nhận tín hiệu SOS không độ trễ',
      quickSosLink: 'Tìm hiểu cảnh báo',
      sectionZonesTitle: 'Vùng an toàn linh hoạt theo thực tế',
      sectionZonesDesc:
        'Khoanh vùng bán kính quanh nhà hoặc đánh dấu tứ giác 4 điểm quanh khuôn viên trường học. Mọi vị trí đều được kiểm tra chéo và lưu lịch sử thay đổi để khôi phục nhanh.',
      sectionZonesLink: 'Thiết lập vùng an toàn',
      sectionAlertsTitle: 'Thông báo tức thì khi có sự cố',
      sectionAlertsDesc:
        'Khi trẻ rời vùng an toàn, nhấn SOS hoặc thiết bị gián đoạn tín hiệu quá 10 giây, phụ huynh được thông báo ngay qua kết nối trực tiếp.',
      sectionAlertsLink: 'Mở trung tâm cảnh báo',
      sectionHistoryTitle: 'Xem lại hành trình và mốc thời gian',
      sectionHistoryDesc:
        'Phát lại lộ trình di chuyển trong 1 giờ, 24 giờ hoặc 7 ngày qua trên bản đồ cùng thông số độ chính xác GPS, tốc độ và mức pin.',
      sectionHistoryLink: 'Xem lịch sử vị trí',
      sectionPrivacyTitle: 'Bảo mật gia đình và xác minh hai bước',
      sectionPrivacyDesc:
        'Phân quyền Người giám hộ và Người xem cho từng hồ sơ trẻ, sắp xếp danh bạ khẩn cấp và bảo vệ tài khoản bằng ứng dụng xác thực.',
      sectionPrivacyLink: 'Quản lý gia đình & bảo mật',
      bottomCtaTitle: 'Sẵn sàng thiết lập không gian gia đình?',
      bottomCtaSubtitle:
        'Tạo tài khoản phụ huynh chỉ trong một phút và ghép nối thiết bị của trẻ.',
      footerBrand: 'CLMS — Hệ thống Giám sát Vị trí Trẻ em',
    },
    auth: {
      loginTitle: 'Đăng nhập vào CLMS',
      loginSubtitle: 'Sử dụng tài khoản phụ huynh để mở cổng giám sát.',
      registerTitle: 'Tạo tài khoản phụ huynh',
      registerSubtitle:
        'Thiết lập tài khoản phụ huynh, sau đó đăng nhập trên ứng dụng di động của trẻ để đăng ký hồ sơ và thiết bị.',
      username: 'Tên đăng nhập',
      password: 'Mật khẩu',
      confirmPassword: 'Xác nhận mật khẩu',
      fullName: 'Họ và tên',
      email: 'Email (tùy chọn)',
      phoneNumber: 'Số điện thoại (tùy chọn)',
      loginSubmit: 'Đăng nhập',
      loginBusy: 'Đang đăng nhập...',
      registerSubmit: 'Tạo tài khoản',
      registerBusy: 'Đang tạo tài khoản...',
      noAccount: 'Chưa có tài khoản?',
      haveAccount: 'Đã có tài khoản?',
      passwordMismatch: 'Mật khẩu xác nhận không khớp.',
      footerNote: 'CLMS — Hệ thống Giám sát Vị trí Trẻ em',
    },
    monitoring: {
      title: 'Theo dõi trực tiếp',
      subtitle: 'Vị trí trên bản đồ, trạng thái vùng an toàn và thông số thiết bị.',
      manageZones: 'Thiết lập vùng an toàn',
      noChildrenTitle: 'Chưa có hồ sơ trẻ nào',
      noChildrenDesc:
        'Đăng nhập ứng dụng CLMS trên điện thoại của trẻ bằng tài khoản phụ huynh này để đăng ký hồ sơ trẻ và bắt đầu theo dõi.',
      addFirstChild: 'Đến Gia đình & Thiết bị',
      statusLiveInside: 'An toàn · Trong vùng',
      statusOutside: 'Cảnh báo · Ngoài vùng',
      statusSignalLost: 'Gián đoạn tín hiệu (>10s)',
      statusUncertain: 'Vị trí chưa xác nhận',
      statusNoData: 'Đang chờ dữ liệu đầu tiên',
      wsConnected: 'Kết nối trực tiếp',
      wsReconnecting: 'Đang kết nối lại...',
      wsDisconnected: 'Ngoại tuyến',
      staleWarningTitle: 'Tín hiệu trực tiếp đang tạm gián đoạn',
      staleWarningDesc:
        'Đã quá 10 giây chưa nhận được cập nhật GPS hợp lệ mới. Đang hiển thị vị trí xác nhận gần nhất.',
      livePosition: 'Bản đồ trực tiếp',
      recenter: 'Căn giữa',
      toggleGrid: 'Lưới tọa độ',
      toggleStreet: 'Bản đồ đường phố',
      searchPlaceholder: 'Tìm địa chỉ, trường học hoặc tọa độ',
      myLocation: 'Vị trí của tôi',
      locating: 'Đang định vị...',
      yourLocation: 'Vị trí của bạn',
      noResults: 'Không tìm thấy địa điểm phù hợp',
      searchFailed: 'Không thể tìm kiếm địa điểm lúc này',
      geoDenied: 'Trình duyệt đã từ chối quyền truy cập vị trí',
      geoUnavailable: 'Không thể xác định vị trí hiện tại của bạn',
      geoUnsupported: 'Trình duyệt này không hỗ trợ định vị',
      telemetryPanel: 'Thông số thiết bị',
      zoneStatusPanel: 'Kiểm tra vùng an toàn',
      accuracy: 'Độ chính xác GPS',
      speed: 'Tốc độ',
      altitude: 'Độ cao',
      activity: 'Trạng thái di chuyển',
      battery: 'Mức pin',
      network: 'Kết nối mạng',
      lastGpsFix: 'Cập nhật GPS cuối',
      recentAlerts: 'Cảnh báo gần đây',
      viewAllAlerts: 'Xem tất cả',
    },
    zones: {
      title: 'Vùng an toàn & Lịch sử',
      subtitle: 'Thiết lập vùng tròn hoặc tứ giác 4 điểm kèm lịch sử khôi phục.',
      circleType: 'Hình tròn (Tâm & bán kính)',
      polygonType: 'Ranh giới 4 điểm',
      zoneName: 'Tên vùng an toàn',
      radiusMeters: 'Bán kính (mét)',
      centerCoords: 'Tọa độ tâm',
      polygonVertices: 'Bốn góc ranh giới (A đến D)',
      saveZone: 'Lưu & kích hoạt vùng',
      deactivateZone: 'Tắt vùng đang bật',
      fitZone: 'Thu gọn vùng',
      auditHistory: 'Lịch sử thay đổi',
      restoreVersion: 'Khôi phục phiên bản',
      mfaTitle: 'Xác minh hai bước',
      mfaDesc: 'Nhập mã 6 chữ số từ ứng dụng xác thực để xác nhận thay đổi.',
      mfaCodeLabel: 'Mã xác minh 6 chữ số',
      mfaVerifyBtn: 'Xác minh và tiếp tục',
    },
    alerts: {
      title: 'Trung tâm cảnh báo',
      subtitle: 'Theo dõi tín hiệu SOS, rời vùng an toàn, mất kết nối và cảnh báo GPS.',
      all: 'Tất cả',
      open: 'Chưa xử lý',
      acknowledged: 'Đã đọc',
      resolved: 'Đã xử lý',
      acknowledge: 'Xác nhận đã đọc',
      resolve: 'Đánh dấu đã xử lý',
      viewOnMap: 'Xem trên bản đồ',
      empty: 'Không có cảnh báo phù hợp bộ lọc.',
    },
    history: {
      title: 'Lịch sử di chuyển',
      subtitle: 'Xem và phát lại lộ trình đã lưu trên bản đồ.',
      last1h: '1 giờ qua',
      last24h: '24 giờ qua',
      last7d: '7 ngày qua',
      play: 'Phát hành trình',
      pause: 'Tạm dừng',
      pointsCount: 'điểm dữ liệu',
      noPoints: 'Không có dữ liệu vị trí trong khoảng thời gian này.',
    },
    family: {
      title: 'Gia đình, Thiết bị & Liên hệ',
      subtitle: 'Quản lý trẻ, mã ghép nối thiết bị, người đồng giám hộ và danh bạ khẩn cấp.',
      tabChildren: 'Trẻ & Lời mời',
      tabDevices: 'Thiết bị & Ghép nối',
      tabAccess: 'Đồng giám hộ',
      tabContacts: 'Liên hệ khẩn cấp',
      inviteParent: 'Mời phụ huynh',
      addContact: 'Thêm liên hệ',
      childrenMobileHint:
        'Hồ sơ trẻ và thiết bị theo dõi được tạo trực tiếp khi bạn đăng nhập bằng tài khoản phụ huynh này trên điện thoại của trẻ.',
      noChildrenYet:
        'Chưa có hồ sơ trẻ nào. Hãy đăng nhập ứng dụng CLMS trên điện thoại của trẻ bằng tài khoản phụ huynh này để đăng ký.',
      editChild: 'Chỉnh sửa',
      pendingInvitations: 'Lời mời đang chờ',
      acceptInvitation: 'Chấp nhận quyền',
      devicesWorkflowTitle: 'Quy trình đăng ký trẻ và thiết bị',
      devicesStep1:
        'Đăng nhập ứng dụng CLMS trên điện thoại của trẻ bằng chính tài khoản phụ huynh này.',
      devicesStep2:
        'Nhập thông tin của trẻ và xác nhận hộp thoại đăng ký thiết bị ngay trên ứng dụng di động.',
      devicesStep3:
        'Hồ sơ trẻ và thiết bị sẽ tự động xuất hiện tại đây để bạn đổi tên, gán lại trẻ hoặc thu hồi.',
      registeredDevicesTitle: 'Thiết bị đã đăng ký',
      filterAll: 'Tất cả',
      filterUnassigned: 'Chưa gán trẻ',
      filterLinked: 'Đã liên kết',
      refreshDevices: 'Làm mới',
      unassignedBadge: 'Chưa gán trẻ',
      linkedToPrefix: 'Đã gán',
      selectChildPlaceholder: '-- Chưa gán trẻ --',
      linkDeviceBtn: 'Liên kết trẻ',
      saveLinkBtn: 'Lưu liên kết',
      renameDevice: 'Đổi tên',
      revokeDevice: 'Thu hồi',
      noRegisteredDevices:
        'Chưa có thiết bị nào được đăng ký. Hãy đăng nhập bằng tài khoản phụ huynh này trên điện thoại của trẻ.',
    },
    settings: {
      title: 'Tài khoản & Bảo mật',
      subtitle: 'Cập nhật hồ sơ phụ huynh, đổi mật khẩu, xác minh hai bước và trạng thái tài khoản.',
      profileTitle: 'Hồ sơ phụ huynh',
      passwordTitle: 'Đổi mật khẩu',
      mfaTitle: 'Xác minh hai bước (TOTP)',
      healthTitle: 'Trạng thái tài khoản & dịch vụ',
      serviceStatus: 'Dịch vụ giám sát',
      operational: 'Hoạt động bình thường',
      unavailable: 'Tạm thời gián đoạn',
      liveChannel: 'Kênh cảnh báo trực tiếp',
      linkedFamily: 'Gia đình đã liên kết',
      accountStatus: 'Trạng thái tài khoản',
      memberSince: 'Tham gia từ',
      lastSynced: 'Đồng bộ gần nhất',
      devDiagnostics: 'Chẩn đoán kỹ thuật (chỉ chế độ phát triển)',
      enrollTotp: 'Thiết lập ứng dụng xác thực',
      activateTotp: 'Kích hoạt xác minh',
      revokeTotp: 'Gỡ ứng dụng xác thực',
    },
  },
};
