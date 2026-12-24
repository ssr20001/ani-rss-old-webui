import api from "@/js/api.js";

// Callers handle errors (status detection is deliberately silent on older backends).
const post = (path, body = null) => api.post(`api/passkey/${path}`, body, {silent: true})

export const passkeyStatus = () => post('status')
export const passkeyLoginOptions = () => post('login/options')
export const passkeyLoginVerify = payload => post('login/verify', payload)
export const passkeyList = () => post('list')
export const passkeyRegisterOptions = () => post('register/options')
export const passkeyRegisterVerify = payload => post('register/verify', payload)
export const passkeyRename = (id, name) => post('rename', {id, name})
export const passkeyDelete = id => post('delete', {id})
