<template>
  <div class="setting">
    <div class="menu-item" v-if="aviso.maquinas.length">
      <el-tooltip :content="textoAviso" placement="bottom">
        <el-button size="small" type="warning" :icon="Warning" @click="irDownloads">{{ T('AvisoEquipeBotao') }} {{ aviso.versao_publicada }} · {{ maquinasAviso }}</el-button>
      </el-tooltip>
    </div>
    <div class="menu-item">
      <el-button size="small" :icon="Key" :loading="copiandoSenha" @click="copiarSenha">{{ T('CopiarSenhaCliente') }}</el-button>
    </div>
    <div class="menu-item">
      <el-switch
          v-model="isDark"
          style="--el-switch-on-color:#18222c"
      >
        <template #active-action>
          <el-icon>
            <Moon/>
          </el-icon>
        </template>
        <template #inactive-action>
          <el-icon>
            <Sunny color="#000"/>
          </el-icon>
        </template>
      </el-switch>
    </div>
    <el-dropdown class="menu-item">
      <div class="title">
        <i class="el-icon el-tooltip__trigger" style="font-size: 24px;">
          <svg preserveAspectRatio="xMidYMid meet" viewBox="0 0 24 24" width="1.2em" height="1.2em">
            <path fill="currentColor"
                  d="m18.5 10l4.4 11h-2.155l-1.201-3h-4.09l-1.199 3h-2.154L16.5 10h2zM10 2v2h6v2h-1.968a18.222 18.222 0 0 1-3.62 6.301a14.864 14.864 0 0 0 2.336 1.707l-.751 1.878A17.015 17.015 0 0 1 9 13.725a16.676 16.676 0 0 1-6.201 3.548l-.536-1.929a14.7 14.7 0 0 0 5.327-3.042A18.078 18.078 0 0 1 4.767 8h2.24A16.032 16.032 0 0 0 9 10.877a16.165 16.165 0 0 0 2.91-4.876L2 6V4h6V2h2zm7.5 10.885L16.253 16h2.492L17.5 12.885z"></path>
          </svg>
        </i>
      </div>
      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item v-for="(v, k) in appStore.setting.langs" @click="changeLang(k)" :key="k">{{ v.name }}</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
    <el-dropdown class="menu-item">
      <div class="title">
        <!--        <el-image class="avatar" :src="user.avatar"></el-image>-->
        <span class="nickname">{{ user.username }}</span>
        <el-icon>
          <el-icon-arrow-down/>
        </el-icon>

      </div>

      <template #dropdown>
        <el-dropdown-menu>
          <el-dropdown-item @click="showChangePwd">{{ T('ChangePassword') }}</el-dropdown-item>
          <el-dropdown-item @click="logout">{{ T('Logout') }}</el-dropdown-item>
        </el-dropdown-menu>
      </template>
    </el-dropdown>
    <changePwdDialog v-model:visible="changePwdVisible"></changePwdDialog>
  </div>
</template>

<script setup>
  import { useUserStore } from '@/store/user'
  import { useAppStore } from '@/store/app'
  import changePwdDialog from '@/components/changePwdDialog.vue'
  import { computed, onMounted, ref } from 'vue'
  import { useRouter } from 'vue-router'
  import { meuAviso } from '@/api/diag'
  import { T } from '@/utils/i18n'
  import { useDark } from '@vueuse/core'
  import { Sunny, Moon, Key, Warning } from '@element-plus/icons'
  import { ElMessage, ElNotification } from 'element-plus'
  import { senhaCliente } from '@/api/download'

  const userStore = useUserStore()
  const user = userStore
  const appStore = useAppStore()

  const logout = () => {
    userStore.logout()
    window.location.reload()
  }

  const changePwdVisible = ref(false)
  const showChangePwd = () => {
    changePwdVisible.value = true
  }
  const changeLang = (v) => {
    appStore.changeLang(v)
  }
  // Copia a senha predefinida do cliente (sempre à vista, ao lado do tema).
  const copiandoSenha = ref(false)
  const copiarSenha = async () => {
    copiandoSenha.value = true
    try {
      const res = await senhaCliente()
      await navigator.clipboard.writeText(res.data.senha)
      ElMessage.success(T('SenhaClienteCopiada'))
    } catch (e) {
      // Erro da API já aparece pelo interceptor; aqui só o da área de transferência.
      if (e instanceof Error) ElMessage.error(T('Error'))
    } finally {
      copiandoSenha.value = false
    }
  }
  // Aviso de Equipe desatualizada ou sem instalar nas máquinas do usuário logado
  // (dados que a própria Equipe envia ao Diagnóstico). Notificação uma vez por sessão.
  const router = useRouter()
  const aviso = ref({ versao_publicada: '', maquinas: [] })
  const textoAviso = computed(() => aviso.value.maquinas.map(m => m.nao_instalada
    ? T('AvisoEquipeSemInstalar', { maquina: m.maquina })
    : T('AvisoEquipeVersao', { maquina: m.maquina, versao: m.versao, nova: aviso.value.versao_publicada })).join(' '))
  // Máquinas no próprio botão: nome, ID e versão (ou "sem instalar").
  const maquinasAviso = computed(() => aviso.value.maquinas.map(m =>
    `${m.maquina} (ID ${m.id}) ${m.nao_instalada ? T('DiagSemInstalar') : m.versao}`).join(', '))
  const irDownloads = () => router.push({ name: 'MyDownload' })
  onMounted(async () => {
    try {
      const res = await meuAviso()
      aviso.value = { versao_publicada: res.data?.versao_publicada || '', maquinas: res.data?.maquinas || [] }
      const chave = 'aviso-equipe-' + aviso.value.versao_publicada
      if (aviso.value.maquinas.length && !sessionStorage.getItem(chave)) {
        sessionStorage.setItem(chave, '1')
        ElNotification({ title: T('AvisoEquipeTitulo'), message: textoAviso.value, type: 'warning', duration: 0 })
      }
    } catch (e) { /* sem aviso */ }
  })
  const isDark = useDark()
  // const toggleDark = useToggle(isDark)
</script>

<style lang="scss" scoped>
.setting {
  margin-left: auto;
  display: flex;
  align-items: center;
  justify-content: space-around;

  .menu-item {
    margin-left: 15px;

    * {
      outline: none;
    }
  }

  .title {
    color: #fff;
    display: flex;
    align-items: center;
    justify-content: space-around;


    .nickname {
      padding: 0 10px;
    }
  }
}
</style>
