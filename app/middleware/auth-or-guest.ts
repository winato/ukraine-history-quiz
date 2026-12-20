// Pages open to signed-in users and guests alike: a guest's identity is an httpOnly cookie created on the
// page itself, so there is nothing to check or redirect on here
export default defineNuxtRouteMiddleware(() => {})
