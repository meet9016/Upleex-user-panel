export interface EndPointApi {
    //Auth
    webLoginRegister: string;
    logout: string;
    updateUserProfile: string;

    //Vendor
    vendorLogin?: string;
    home: string;
    webSubCategoryList: string;
    webCategoryProductList: string;
    webSingleProductList: string;
    webVendorProductList: string;
    webAllCityList: string;
    webProductSuggestionList: string;
    webSearchProductList: string;
    webRelatedProductList: string;

    //Product details
    webGetQuote: string;
    quoteCreateOrder: string;
    quoteList: string;
    quoteById: string;
    userDashboard: string;
    quoteVerifyPayment: string;

    // Content
    blogList: string;
    singleBlog: string;
    faqList: string;

    // Cart
    webAddToCart: string;
    webCartList: string;
    webRemoveCart: string;
    webUpdateCart: string;
    webClearCart: string;
    businessRegister: string;
    
    // Payment
    createOrder: string;
    verifyPayment: string;
    userOrders: string;
    
    // Priority plans
    getPriorityPlans?: string;

    // Services
    serviceCategoryList: string;
    serviceList: string;
    serviceDetails: string;
    bannerList: string;
    approvedLogos: string;
    
    // Contact
    createContact: string;

    // Wishlist
    webWishlistList: string;
    webAddToWishlist: string;
    webRemoveWishlist: string;
    webToggleWishlist: string;
    webCheckWishlist: string;

    //fcm
    registerFcmToken?: string;

    // Rent availability
    rentAvailability: string;

    // Dynamic Pages
    getDynamicPageBySlug: string;
    // Addresses
    addAddress: string;
    listAddresses: string;
    updateAddress: string;
    deleteAddress: string;
    setDefaultAddress: string;
    
    // Shipping
    calculateShipping: string;

    // Support Chat
    supportChatInit: string;
    supportChatMessages: string;
    supportChatSend: string;
    supportChatMarkRead: string;
}

// Define and export the API endpoint object
const endPointApi: EndPointApi = {
    //Auth
    webLoginRegister: 'web-login-register',
    logout: 'auth/logout',
    updateUserProfile: 'auth/update-profile',

    //Vendor
    vendorLogin: 'vendor/auth/vendor-login',
    home: 'categories/getall',
    webSubCategoryList: 'subcategories/getall',
    webCategoryProductList: 'products/getall',
    webSingleProductList: 'products/getById',
    webVendorProductList: 'products/web-vendor-product-list',
    webAllCityList: 'vendor-india-city-list',
    webProductSuggestionList: 'web-product-suggestion-list',
    webSearchProductList: 'web-search-product-list',
    webRelatedProductList: 'products/related-products',

    //Product details
    webGetQuote: 'quote/create-quote',
    quoteCreateOrder: 'quote/create-order',
    quoteList: 'quote/getall',
    quoteById: 'quote/getById',
    userDashboard: 'quote/user-dashboard',
    quoteVerifyPayment: 'quote/verify-payment',

    // Content
    blogList: 'blogs/getall',
    singleBlog: 'blogs/getbyid',
    faqList: 'faqs/getall',

    // Cart
    webAddToCart: 'cart/web-add-to-cart',
    webCartList: 'cart/web-cart-list',
    webRemoveCart: 'cart/web-remove-cart',
    webUpdateCart: 'cart/web-update-cart',
    webClearCart: 'cart/web-clear-cart',
    businessRegister: 'vendor/auth/business-register',
    
    // Payment
    createOrder: 'payment/create-order',
    verifyPayment: 'payment/verify-payment',
    userOrders: 'payment/user-orders',
    // Priority plans
    getPriorityPlans: 'priority-plans/getall',

    // Services
    serviceCategoryList: 'service-categories/getall',
    serviceList: 'services/getall',
    serviceDetails: 'services/getById',
    bannerList: 'banners/getall',
    approvedLogos: 'vendor-kyc/approved-logos',
    
    // Contact
    createContact: 'create-contact',

    // Wishlist
    webWishlistList: 'wishlist/web-wishlist-list',
    webAddToWishlist: 'wishlist/web-add-to-wishlist',
    webRemoveWishlist: 'wishlist/web-remove-wishlist',
    webToggleWishlist: 'wishlist/web-toggle-wishlist',
    webCheckWishlist: 'wishlist/web-check-wishlist',

    //fcm
    registerFcmToken: 'auth/register-fcm',

    // Rent availability
    rentAvailability: 'products/rent-availability',

    // Dynamic Pages
    getDynamicPageBySlug: 'dynamic-pages/:slug',
    // Addresses
    addAddress: 'addresses/web-add-address',
    listAddresses: 'addresses/web-list-addresses',
    updateAddress: 'addresses/web-update-address',
    deleteAddress: 'addresses/web-delete-address',
    setDefaultAddress: 'addresses/web-set-default-address',
    
    // Shipping
    calculateShipping: 'shipping/calculate',

    // Support Chat
    supportChatInit: 'support-chat/init',
    supportChatMessages: 'support-chat/messages',
    supportChatSend: 'support-chat/send',
    supportChatMarkRead: 'support-chat/mark-read',
};



export default endPointApi;
