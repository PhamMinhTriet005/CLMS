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
  };
  nav: {
    features: string;
    howItWorks: string;
    safety: string;
    monitoring: string;
    safeZones: string;
    alerts: string;
    history: string;
    family: string;
    settings: string;
    familyWorkspace: string;
  };
  landing: {
    heroPill: string;
    heroTitlePrefix: string;
    heroTitleHighlight: string;
    heroSubtitle: string;
    ctaPrimary: string;
    ctaSecondary: string;
    trust1: string;
    trust2: string;
    trust3: string;
    previewChild: string;
    previewSafe: string;
    previewZoneLabel: string;
    previewCadence: string;
    previewAccuracy: string;
    previewBattery: string;
    featuresEyebrow: string;
    featuresTitle: string;
    featuresSubtitle: string;
    feature1Title: string;
    feature1Desc: string;
    feature2Title: string;
    feature2Desc: string;
    feature3Title: string;
    feature3Desc: string;
    feature4Title: string;
    feature4Desc: string;
    stepsEyebrow: string;
    stepsTitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
    safetyEyebrow: string;
    safetyTitle: string;
    pillar1Title: string;
    pillar1Desc: string;
    pillar2Title: string;
    pillar2Desc: string;
    pillar3Title: string;
    pillar3Desc: string;
    ctaBannerTitle: string;
    ctaBannerSubtitle: string;
    footerNote: string;
  };
  auth: {
    showcaseTitle: string;
    showcaseSubtitle: string;
    showcaseCardTitle: string;
    showcaseCardBody: string;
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
    telemetryPanel: string;
    nVersionPanel: string;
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
    addChild: string;
    registerDevice: string;
    inviteParent: string;
    addContact: string;
    pendingInvitations: string;
    acceptInvitation: string;
    oneTimeTokenTitle: string;
    oneTimeTokenWarn: string;
  };
  settings: {
    title: string;
    subtitle: string;
    profileTitle: string;
    passwordTitle: string;
    mfaTitle: string;
    healthTitle: string;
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
      signUp: 'Sign up',
      getStarted: 'Get started',
      openDashboard: 'Open dashboard',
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
      backToHome: 'Back to home',
      noData: 'No data available',
    },
    nav: {
      features: 'Features',
      howItWorks: 'How it works',
      safety: 'Safety & Security',
      monitoring: 'Live Monitoring',
      safeZones: 'Safe Zones',
      alerts: 'Alerts',
      history: 'Location History',
      family: 'Family & Devices',
      settings: 'Account & Security',
      familyWorkspace: 'Parent Portal',
    },
    landing: {
      heroPill: 'Real-time Family Safety Platform',
      heroTitlePrefix: 'Know your child is safe with ',
      heroTitleHighlight: '1-second precision.',
      heroSubtitle:
        'CLMS connects your child’s Android smartphone or smartwatch to an interactive parent dashboard with N-version geofence voting, 10-second signal-loss detection, and instant priority SOS alerts.',
      ctaPrimary: 'Create parent account',
      ctaSecondary: 'Sign in to portal',
      trust1: 'MQTTS TLS & Argon2id Security',
      trust2: '2-of-3 N-Version Geofencing',
      trust3: '10s Signal-Loss Watchdog (SR1)',
      previewChild: 'Minh An · School Campus',
      previewSafe: 'Inside Safe Zone (3/3)',
      previewZoneLabel: 'Primary Safe Zone · 150 m',
      previewCadence: '1.0s Live',
      previewAccuracy: '± 4.2 m',
      previewBattery: '88% Online',
      featuresEyebrow: 'Capabilities',
      featuresTitle: 'Engineered for reliability when every second counts',
      featuresSubtitle:
        'Built from our safety-critical software engineering specification with dual-database durability and real-time WebSocket push notifications.',
      feature1Title: '1-Second Live Tracking & Trail',
      feature1Desc:
        'Stream validated GPS coordinates, speed, altitude, activity state, and battery telemetry over encrypted MQTTS with automatic HTTP fallback.',
      feature2Title: 'Circular & 4-Point Safe Zones',
      feature2Desc:
        'Draw 1-point radius circles or 4-vertex polygon boundaries evaluated by three independent geometric algorithms with immutable version rollback.',
      feature3Title: 'Priority SOS & Instant Alerts',
      feature3Desc:
        'Emergency SOS signals bypass telemetry rate limits on a dedicated lane and push immediately over WebSocket to every authorized parent.',
      feature4Title: 'TOTP MFA & Access Governance',
      feature4Desc:
        'Role-based Guardian and Viewer access, prioritized emergency contacts, immutable security audit logs, and optional TOTP step-up verification.',
      stepsEyebrow: 'Workflow',
      stepsTitle: 'Up and monitoring in three clear steps',
      step1Title: '1. Create family profile',
      step1Desc:
        'Sign up as a parent, register your child’s profile, and configure prioritized emergency contacts and co-guardians.',
      step2Title: '2. Pair the child device',
      step2Desc:
        'Generate a one-time cryptographic device token in the web portal and sign in on the CLMS Android Child App.',
      step3Title: '3. Monitor & protect live',
      step3Desc:
        'Set circular or four-point safe zones on the interactive map and receive real-time exit, offline, and SOS alerts.',
      safetyEyebrow: 'Dependability & Safety Engineering',
      safetyTitle: 'Fail-safe architecture by design',
      pillar1Title: 'SR1 — Never show stale GPS as live',
      pillar1Desc:
        'If valid telemetry pauses for more than 10 seconds, CLMS flags tracking as unavailable, dims the marker, and preserves the last valid timestamp.',
      pillar2Title: 'SR2 — Never assume Inside on uncertainty',
      pillar2Desc:
        'Low-accuracy spikes, stationary GPS jumps, or malformed zone configurations trigger parent uncertainty alerts instead of silent false safety.',
      pillar3Title: 'SEC-01 / 02 / 03 — Defense in depth',
      pillar3Desc:
        'Unique hashed device tokens, parent-child ownership checks on every request, immutable audit trails, and per-device telemetry throttling.',
      ctaBannerTitle: 'Ready to monitor with confidence?',
      ctaBannerSubtitle:
        'Start protecting your family with real-time location visibility and verified safe zones.',
      footerNote:
        "CLMS — Children's Location Monitoring System · Group G06 · Built for Web & Android",
    },
    auth: {
      showcaseTitle: 'Safety visibility, without guesswork.',
      showcaseSubtitle:
        'Monitor live positions, configure circular or four-point safe zones, and respond immediately to SOS alerts from any browser.',
      showcaseCardTitle: 'Synchronized with CLMS Android Child App',
      showcaseCardBody:
        'Telemetry is validated on-device and in the cloud with independent GPS and battery freshness checks.',
      loginTitle: 'Sign in to CLMS',
      loginSubtitle: 'Enter your parent account credentials to open the monitoring portal.',
      registerTitle: 'Create parent account',
      registerSubtitle: 'Set up your guardian account to manage children, devices, and safe zones.',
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
    },
    monitoring: {
      title: 'Live Monitoring',
      subtitle: 'Real-time GPS tracking, N-version geofence verdict, and device telemetry.',
      manageZones: 'Configure safe zone',
      noChildrenTitle: 'No children registered yet',
      noChildrenDesc:
        'Add your first child profile and pair their Android device to begin live monitoring.',
      addFirstChild: 'Go to Family & Devices',
      statusLiveInside: 'Safe · Inside zone',
      statusOutside: 'Alert · Outside zone',
      statusSignalLost: 'Signal lost (>10s)',
      statusUncertain: 'Location unconfirmed',
      statusNoData: 'Waiting for first fix',
      wsConnected: 'Live WebSocket',
      wsReconnecting: 'Reconnecting...',
      wsDisconnected: 'Offline',
      staleWarningTitle: 'Live tracking signal unavailable',
      staleWarningDesc:
        'More than 10 seconds have passed without a valid GPS update. The marker shows the last confirmed position.',
      livePosition: 'Live Map',
      recenter: 'Recenter',
      toggleGrid: 'Grid view',
      toggleStreet: 'Street map',
      telemetryPanel: 'Device Telemetry',
      nVersionPanel: 'N-Version Geofence Engine',
      accuracy: 'GPS accuracy',
      speed: 'Speed',
      altitude: 'Altitude',
      activity: 'Motion activity',
      battery: 'Battery level',
      network: 'Network status',
      lastGpsFix: 'Last valid GPS fix',
      recentAlerts: 'Recent Alerts',
      viewAllAlerts: 'View all alerts',
    },
    zones: {
      title: 'Safe Zones & Audit',
      subtitle: 'Configure 1-point circular or 4-point polygonal boundaries with version rollback.',
      circleType: '1-Point Circle',
      polygonType: '4-Point Polygon',
      zoneName: 'Zone name',
      radiusMeters: 'Radius (meters)',
      centerCoords: 'Center coordinates',
      polygonVertices: 'Four boundary vertices (A → B → C → D)',
      saveZone: 'Save & activate zone',
      deactivateZone: 'Deactivate active zone',
      auditHistory: 'Immutable Audit History',
      restoreVersion: 'Restore this version',
      mfaTitle: 'Step-up MFA verification',
      mfaDesc: 'Enter the 6-digit code from your authenticator app to authorize this safe-zone change.',
      mfaCodeLabel: '6-digit verification code',
      mfaVerifyBtn: 'Verify and continue',
    },
    alerts: {
      title: 'Alerts Center',
      subtitle: 'Monitor SOS emergencies, zone exits, offline warnings, and GPS uncertainty events.',
      all: 'All',
      open: 'Open',
      acknowledged: 'Acknowledged',
      resolved: 'Resolved',
      acknowledge: 'Acknowledge',
      resolve: 'Mark resolved',
      viewOnMap: 'View on map',
      empty: 'No alerts match the selected filters.',
    },
    history: {
      title: 'Location History & Replay',
      subtitle: 'Inspect historical movement paths stored in MongoDB Atlas.',
      last1h: 'Last 1 hour',
      last24h: 'Last 24 hours',
      last7d: 'Last 7 days',
      play: 'Play route',
      pause: 'Pause',
      pointsCount: 'points loaded',
      noPoints: 'No location points recorded in the selected window.',
    },
    family: {
      title: 'Family, Devices & Contacts',
      subtitle: 'Manage child profiles, Android device tokens, co-guardians, and emergency contacts.',
      tabChildren: 'Children & Invitations',
      tabDevices: 'Devices & Pairing',
      tabAccess: 'Co-Guardians',
      tabContacts: 'Emergency Contacts',
      addChild: 'Add child',
      registerDevice: 'Register device',
      inviteParent: 'Invite parent',
      addContact: 'Add contact',
      pendingInvitations: 'Pending invitations',
      acceptInvitation: 'Accept access',
      oneTimeTokenTitle: 'One-Time Device Token Issued',
      oneTimeTokenWarn:
        'Copy this token now. For security (SEC-01), it is hashed on the server and cannot be viewed again.',
    },
    settings: {
      title: 'Account & Security Settings',
      subtitle: 'Manage your parent profile, password, TOTP multi-factor authentication, and backend health.',
      profileTitle: 'Parent Profile',
      passwordTitle: 'Change Password',
      mfaTitle: 'Authenticator App (TOTP MFA)',
      healthTitle: 'Live System Health',
      enrollTotp: 'Set up authenticator app',
      activateTotp: 'Activate MFA',
      revokeTotp: 'Revoke MFA',
    },
  },
  vi: {
    common: {
      brandName: 'CLMS',
      brandTagline: 'Giám sát an toàn cho trẻ',
      signIn: 'Đăng nhập',
      signUp: 'Đăng ký',
      getStarted: 'Bắt đầu ngay',
      openDashboard: 'Vào bảng điều khiển',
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
      backToHome: 'Về trang chủ',
      noData: 'Chưa có dữ liệu',
    },
    nav: {
      features: 'Tính năng',
      howItWorks: 'Cách hoạt động',
      safety: 'An toàn & Bảo mật',
      monitoring: 'Theo dõi trực tiếp',
      safeZones: 'Vùng an toàn',
      alerts: 'Cảnh báo',
      history: 'Lịch sử di chuyển',
      family: 'Gia đình & Thiết bị',
      settings: 'Tài khoản & Bảo mật',
      familyWorkspace: 'Cổng phụ huynh',
    },
    landing: {
      heroPill: 'Nền tảng an toàn gia đình thời gian thực',
      heroTitlePrefix: 'An tâm bảo vệ trẻ với độ chính xác ',
      heroTitleHighlight: 'từng giây.',
      heroSubtitle:
        'CLMS kết nối thiết bị Android của trẻ với bảng điều khiển phụ huynh, tích hợp bộ đánh giá vùng an toàn N-Version, phát hiện mất tín hiệu sau 10 giây và cảnh báo SOS khẩn cấp.',
      ctaPrimary: 'Tạo tài khoản phụ huynh',
      ctaSecondary: 'Đăng nhập cổng thông tin',
      trust1: 'Bảo mật MQTTS TLS & Argon2id',
      trust2: 'Đa phiên bản N-Version 2/3',
      trust3: 'Cảnh báo mất tín hiệu 10s (SR1)',
      previewChild: 'Minh An · Khuôn viên trường',
      previewSafe: 'Trong vùng an toàn (3/3)',
      previewZoneLabel: 'Vùng an toàn chính · 150 m',
      previewCadence: '1.0s Trực tiếp',
      previewAccuracy: '± 4.2 m',
      previewBattery: '88% Trực tuyến',
      featuresEyebrow: 'Khả năng hệ thống',
      featuresTitle: 'Thiết kế tin cậy cho từng khoảnh khắc quan trọng',
      featuresSubtitle:
        'Xây dựng chuẩn xác theo đặc tả kỹ thuật phần mềm an toàn với lưu trữ kép MySQL + MongoDB Atlas và thông báo WebSocket tức thì.',
      feature1Title: 'Theo dõi trực tiếp mỗi 1 giây',
      feature1Desc:
        'Truyền tọa độ GPS, tốc độ, độ cao, trạng thái vận động và mức pin qua MQTTS mã hóa cùng dự phòng HTTP tự động.',
      feature2Title: 'Vùng tròn & Đa giác 4 điểm',
      feature2Desc:
        'Thiết lập vùng tròn bán kính hoặc tứ giác 4 đỉnh với 3 thuật toán hình học độc lập và khả năng khôi phục phiên bản cũ.',
      feature3Title: 'Cảnh báo SOS ưu tiên tức thì',
      feature3Desc:
        'Tín hiệu SOS bỏ qua giới hạn lưu lượng thông thường và đẩy ngay qua WebSocket đến mọi phụ huynh được ủy quyền.',
      feature4Title: 'Xác thực 2 lớp TOTP & Phân quyền',
      feature4Desc:
        'Phân quyền Guardian/Viewer chặt chẽ, danh bạ khẩn cấp theo thứ tự ưu tiên, nhật ký bất biến và hỗ trợ TOTP MFA.',
      stepsEyebrow: 'Quy trình',
      stepsTitle: 'Sẵn sàng giám sát chỉ với ba bước',
      step1Title: '1. Tạo hồ sơ gia đình',
      step1Desc:
        'Đăng ký tài khoản phụ huynh, thêm hồ sơ trẻ và cấu hình danh bạ liên hệ khẩn cấp.',
      step2Title: '2. Liên kết thiết bị trẻ',
      step2Desc:
        'Tạo mã thiết bị dùng một lần trên web và đăng nhập vào ứng dụng CLMS trên điện thoại của trẻ.',
      step3Title: '3. Giám sát & bảo vệ trực tiếp',
      step3Desc:
        'Thiết lập vùng an toàn trên bản đồ và nhận cảnh báo rời vùng, mất kết nối hoặc SOS ngay lập tức.',
      safetyEyebrow: 'Kỹ thuật an toàn & độ tin cậy',
      safetyTitle: 'Kiến trúc an toàn ngay từ gốc',
      pillar1Title: 'SR1 — Không hiển thị GPS cũ như đang trực tiếp',
      pillar1Desc:
        'Nếu quá 10 giây không có vị trí hợp lệ mới, hệ thống đánh dấu mất tín hiệu và giữ rõ thời điểm cập nhật cuối.',
      pillar2Title: 'SR2 — Không mặc định an toàn khi dữ liệu bất thường',
      pillar2Desc:
        'Sai số GPS lớn, bước nhảy bất thường hoặc cấu hình vùng lỗi sẽ phát cảnh báo chưa xác nhận thay vì báo an toàn giả.',
      pillar3Title: 'SEC-01 / 02 / 03 — Phòng thủ nhiều lớp',
      pillar3Desc:
        'Băm mã thiết bị, kiểm tra quyền sở hữu trên mọi API, nhật ký kiểm toán bất biến và giới hạn tần suất theo thiết bị.',
      ctaBannerTitle: 'Sẵn sàng bảo vệ gia đình bạn?',
      ctaBannerSubtitle:
        'Bắt đầu theo dõi vị trí trực tiếp và thiết lập vùng an toàn ngay hôm nay.',
      footerNote: 'CLMS — Hệ thống Giám sát Vị trí Trẻ em · Nhóm G06 · Web & Android',
    },
    auth: {
      showcaseTitle: 'Theo dõi rõ ràng, không phỏng đoán.',
      showcaseSubtitle:
        'Xem vị trí trực tiếp, thiết lập vùng an toàn và phản hồi cảnh báo SOS kịp thời ngay trên trình duyệt.',
      showcaseCardTitle: 'Đồng bộ với ứng dụng Android CLMS',
      showcaseCardBody:
        'Dữ liệu vị trí được xác thực hai đầu cùng trạng thái GPS và pin độc lập.',
      loginTitle: 'Đăng nhập CLMS',
      loginSubtitle: 'Nhập tài khoản phụ huynh để vào không gian giám sát.',
      registerTitle: 'Tạo tài khoản phụ huynh',
      registerSubtitle: 'Đăng ký tài khoản người giám hộ để quản lý trẻ, thiết bị và vùng an toàn.',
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
    },
    monitoring: {
      title: 'Theo dõi trực tiếp',
      subtitle: 'Vị trí GPS thời gian thực, kết quả N-Version và thông số thiết bị.',
      manageZones: 'Thiết lập vùng an toàn',
      noChildrenTitle: 'Chưa có hồ sơ trẻ nào',
      noChildrenDesc: 'Thêm hồ sơ trẻ và ghép nối thiết bị Android để bắt đầu theo dõi.',
      addFirstChild: 'Đến Gia đình & Thiết bị',
      statusLiveInside: 'An toàn · Trong vùng',
      statusOutside: 'Cảnh báo · Ngoài vùng',
      statusSignalLost: 'Mất tín hiệu (>10s)',
      statusUncertain: 'Vị trí chưa xác nhận',
      statusNoData: 'Chờ dữ liệu đầu tiên',
      wsConnected: 'WebSocket trực tuyến',
      wsReconnecting: 'Đang kết nối lại...',
      wsDisconnected: 'Ngoại tuyến',
      staleWarningTitle: 'Mất tín hiệu theo dõi trực tiếp',
      staleWarningDesc:
        'Đã quá 10 giây chưa nhận được cập nhật GPS hợp lệ. Điểm ghim thể hiện vị trí xác nhận cuối cùng.',
      livePosition: 'Bản đồ trực tiếp',
      recenter: 'Căn giữa',
      toggleGrid: 'Lưới tọa độ',
      toggleStreet: 'Bản đồ đường phố',
      telemetryPanel: 'Thông số thiết bị',
      nVersionPanel: 'Bộ đánh giá N-Version',
      accuracy: 'Độ chính xác GPS',
      speed: 'Tốc độ',
      altitude: 'Độ cao',
      activity: 'Hoạt động',
      battery: 'Mức pin',
      network: 'Kết nối mạng',
      lastGpsFix: 'Cập nhật GPS cuối',
      recentAlerts: 'Cảnh báo gần đây',
      viewAllAlerts: 'Xem tất cả',
    },
    zones: {
      title: 'Vùng an toàn & Kiểm toán',
      subtitle: 'Thiết lập vùng tròn 1 điểm hoặc đa giác 4 đỉnh và khôi phục lịch sử.',
      circleType: 'Hình tròn 1 tâm',
      polygonType: 'Đa giác 4 điểm',
      zoneName: 'Tên vùng an toàn',
      radiusMeters: 'Bán kính (mét)',
      centerCoords: 'Tọa độ tâm',
      polygonVertices: 'Bốn đỉnh theo thứ tự (A → B → C → D)',
      saveZone: 'Lưu & kích hoạt vùng',
      deactivateZone: 'Tắt vùng đang hoạt động',
      auditHistory: 'Nhật ký thay đổi bất biến',
      restoreVersion: 'Khôi phục phiên bản này',
      mfaTitle: 'Xác minh MFA bổ sung',
      mfaDesc: 'Nhập mã 6 chữ số từ ứng dụng xác thực để phê duyệt thay đổi vùng.',
      mfaCodeLabel: 'Mã xác minh 6 chữ số',
      mfaVerifyBtn: 'Xác minh và tiếp tục',
    },
    alerts: {
      title: 'Trung tâm cảnh báo',
      subtitle: 'Theo dõi tín hiệu SOS, rời vùng an toàn, mất tín hiệu và cảnh báo sai số GPS.',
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
      subtitle: 'Xem lại hành trình được lưu trữ trên MongoDB Atlas.',
      last1h: '1 giờ qua',
      last24h: '24 giờ qua',
      last7d: '7 ngày qua',
      play: 'Phát hành trình',
      pause: 'Tạm dừng',
      pointsCount: 'điểm dữ liệu',
      noPoints: 'Không có dữ liệu vị trí trong khoảng thời gian đã chọn.',
    },
    family: {
      title: 'Gia đình, Thiết bị & Liên hệ',
      subtitle: 'Quản lý trẻ, mã thiết bị Android, người đồng giám hộ và danh bạ khẩn cấp.',
      tabChildren: 'Trẻ & Lời mời',
      tabDevices: 'Thiết bị & Ghép nối',
      tabAccess: 'Đồng giám hộ',
      tabContacts: 'Liên hệ khẩn cấp',
      addChild: 'Thêm trẻ',
      registerDevice: 'Đăng ký thiết bị',
      inviteParent: 'Mời phụ huynh',
      addContact: 'Thêm liên hệ',
      pendingInvitations: 'Lời mời đang chờ',
      acceptInvitation: 'Chấp nhận quyền',
      oneTimeTokenTitle: 'Mã thiết bị dùng một lần',
      oneTimeTokenWarn:
        'Hãy sao chép mã ngay bây giờ. Vì lý do bảo mật (SEC-01), máy chủ chỉ lưu mã băm và không hiển thị lại.',
    },
    settings: {
      title: 'Tài khoản & Bảo mật',
      subtitle: 'Cập nhật hồ sơ, đổi mật khẩu, bật xác thực TOTP MFA và kiểm tra hệ thống.',
      profileTitle: 'Hồ sơ phụ huynh',
      passwordTitle: 'Đổi mật khẩu',
      mfaTitle: 'Ứng dụng xác thực (TOTP MFA)',
      healthTitle: 'Trạng thái hệ thống',
      enrollTotp: 'Thiết lập ứng dụng xác thực',
      activateTotp: 'Kích hoạt MFA',
      revokeTotp: 'Thu hồi MFA',
    },
  },
};
