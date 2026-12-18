import axios from 'axios'
import request from '@/utils/request'
import { getToken } from '@/utils/auth'
import { useUserStore } from '@/store/user'
import { pinia } from '@/store'

// Tela Diagnóstico: logs enviados pela Equipe (só administradores).
export function lista () {
  return request({ url: '/diag/lista', method: 'get' })
}

export function envios (id) {
  return request({ url: '/diag/envios', method: 'get', params: { id } })
}

export function arquivo (id, nome, soErros) {
  return request({
    url: '/diag/arquivo',
    method: 'get',
    params: { id, nome, filtro: soErros ? 'erros' : '' },
  })
}

export async function baixarArquivo (id, nome) {
  const userStore = useUserStore(pinia)
  const token = userStore.token || getToken()
  const res = await axios.get(`${import.meta.env.VITE_SERVER_API}/diag/arquivo`, {
    params: { id, nome, baixar: 1 },
    responseType: 'blob',
    headers: { 'api-token': token },
  })
  const url = URL.createObjectURL(res.data)
  const a = document.createElement('a')
  a.href = url
  a.download = `${id}-${nome}`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

// Máquinas do usuário logado com a Equipe desatualizada ou sem instalar.
export function meuAviso () {
  return request({ url: '/diag/meu-aviso', method: 'get' })
}
