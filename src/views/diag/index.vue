<template>
  <div>
    <el-card shadow="hover">
      <template #header>
        <div style="display: flex; justify-content: space-between; align-items: center">
          <span>{{ T('Diagnostico') }}</span>
          <el-button size="small" :loading="carregando" @click="carregar">{{ T('Refresh') }}</el-button>
        </div>
      </template>
      <p style="margin-top: 0; color: var(--el-text-color-secondary)">{{ T('DiagNota') }}</p>
      <p v-if="versoes.length" style="margin-top: 0; font-weight: 600">
        {{ T('DiagVersoesPublicadas') }}:
        <el-tag v-for="v in versoes" :key="v.tipo" type="success" style="margin-left: 6px">{{ v.nome }} {{ v.versao }}</el-tag>
      </p>
      <el-table :data="dispositivos" v-loading="carregando" border size="small" highlight-current-row
                @row-click="abrir" :empty-text="T('DiagVazio')" style="cursor: pointer">
        <el-table-column prop="id" label="ID" width="120"/>
        <el-table-column prop="maquina" :label="T('DiagMaquina')" min-width="140"/>
        <el-table-column prop="usuario" :label="T('DiagUsuario')" width="120"/>
        <el-table-column :label="T('Version')" width="150">
          <template #default="{ row }">
            {{ row.versao }}
            <el-tooltip v-if="desatualizada(row)" :content="T('DiagDesatualizada') + ' ' + publicada">
              <el-tag type="warning" size="small" style="margin-left: 4px">!</el-tag>
            </el-tooltip>
            <el-tooltip v-if="row.nao_instalada" :content="T('DiagNaoInstalada')">
              <el-tag type="danger" size="small" style="margin-left: 4px">{{ T('DiagSemInstalar') }}</el-tag>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column :label="T('DiagUltimoContato')" width="200">
          <template #default="{ row }">
            {{ contato(row) }}
            <el-tag v-if="row.motivo === 'fechar'" type="info" size="small" style="margin-left: 4px">{{ T('DiagFechada') }}</el-tag>
            <el-tooltip v-if="atrasado(row)" :content="T('DiagAtrasado')">
              <el-tag type="info" size="small" style="margin-left: 4px">!</el-tag>
            </el-tooltip>
          </template>
        </el-table-column>
        <el-table-column :label="T('DiagUltimoEnvio')" width="190">
          <template #default="{ row }">
            {{ row.ultimo }}
          </template>
        </el-table-column>
        <el-table-column :label="T('DiagErros')" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.erros ? 'danger' : 'success'" size="small">{{ row.erros }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column :label="T('DiagAvisos')" width="90" align="center">
          <template #default="{ row }">
            <el-tag :type="row.avisos ? 'warning' : 'info'" size="small">{{ row.avisos }}</el-tag>
          </template>
        </el-table-column>
        <el-table-column prop="envios" :label="T('DiagEnvios')" width="80" align="center"/>
      </el-table>
    </el-card>

    <el-drawer v-model="aberto" size="80%" :title="tituloDrawer" destroy-on-close>
      <el-row :gutter="12" style="height: 100%">
        <el-col :span="7" style="height: 100%; overflow: auto">
          <el-table :data="listaEnvios" v-loading="carregandoEnvios" size="small" highlight-current-row
                    @row-click="ver" style="cursor: pointer">
            <el-table-column prop="data" :label="T('DiagUltimoEnvio')"/>
            <el-table-column :label="T('DiagErros')" width="70" align="center">
              <template #default="{ row }">
                <el-tag :type="row.erros ? 'danger' : 'success'" size="small">{{ row.erros }}</el-tag>
              </template>
            </el-table-column>
            <el-table-column :label="T('DiagAvisos')" width="70" align="center">
              <template #default="{ row }">{{ row.avisos }}</template>
            </el-table-column>
          </el-table>
        </el-col>
        <el-col :span="17" style="height: 100%; display: flex; flex-direction: column">
          <div style="margin-bottom: 8px; display: flex; gap: 12px; align-items: center" v-if="envioAtual">
            <el-checkbox v-model="soErros" @change="ver(envioAtual)">{{ T('DiagSoErros') }}</el-checkbox>
            <el-button size="small" @click="baixar">{{ T('DiagBaixar') }}</el-button>
            <span style="color: var(--el-text-color-secondary)">{{ envioAtual.nome }} · {{ (envioAtual.tamanho / 1024).toFixed(0) }} KB</span>
          </div>
          <pre v-loading="carregandoTexto" class="diag-texto">{{ texto }}</pre>
        </el-col>
      </el-row>
    </el-drawer>
  </div>
</template>

<script setup>
  import { computed, onMounted, ref } from 'vue'
  import { ElMessage } from 'element-plus'
  import { T } from '@/utils/i18n'
  import { lista, envios, arquivo, baixarArquivo } from '@/api/diag'
  import { info as infoDownloads } from '@/api/download'

  const dispositivos = ref([])
  const carregando = ref(false)
  const aberto = ref(false)
  const atual = ref(null)
  const listaEnvios = ref([])
  const carregandoEnvios = ref(false)
  const envioAtual = ref(null)
  const texto = ref('')
  const carregandoTexto = ref(false)
  const soErros = ref(false)

  const tituloDrawer = computed(() => atual.value ? `${atual.value.maquina} (${atual.value.id}) · ${atual.value.usuario}` : '')

  // Sinal mais recente: envio de logs ou ping (abrir, a cada 15 min, fechar).
  const contato = (row) => ((row.contato || '') > (row.ultimo || '') ? row.contato : row.ultimo)
  const atrasado = (row) => {
    const d = new Date(String(contato(row)).replace(' ', 'T'))
    return !isNaN(d) && Date.now() - d.getTime() > 24 * 60 * 60 * 1000
  }

  // Versão publicada da Equipe (Downloads). Máquinas da Equipe abaixo dela ficam marcadas.
  const publicada = ref('')
  const versoes = ref([])
  const menor = (a, b) => {
    const pa = String(a).split('.'), pb = String(b).split('.')
    for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
      const x = parseInt(pa[i] || 0), y = parseInt(pb[i] || 0)
      if (x !== y) return x < y
    }
    return false
  }
  const desatualizada = (row) => row.id !== 'vps-relay' && !/mac|linux/i.test(row.plataforma || '') && publicada.value && row.versao && menor(row.versao, publicada.value)

  const carregar = async () => {
    carregando.value = true
    try {
      const res = await lista()
      dispositivos.value = res.data || []
      try {
        const d = await infoDownloads()
        publicada.value = ((d.data || []).find(x => x.tipo === 'equipe') || {}).versao || ''
        const nomes = { equipe: 'Equipe', cliente: 'Cliente', 'cliente-x86': 'Cliente 32 bits' }
        versoes.value = (d.data || []).filter(x => nomes[x.tipo] && x.versao).map(x => ({ tipo: x.tipo, nome: nomes[x.tipo], versao: x.versao }))
      } catch (e) { publicada.value = ''; versoes.value = [] }
    } finally {
      carregando.value = false
    }
  }

  const abrir = async (row) => {
    atual.value = row
    aberto.value = true
    envioAtual.value = null
    texto.value = ''
    listaEnvios.value = []
    carregandoEnvios.value = true
    try {
      const res = await envios(row.id)
      listaEnvios.value = res.data || []
      if (listaEnvios.value.length) ver(listaEnvios.value[0])
    } finally {
      carregandoEnvios.value = false
    }
  }

  const ver = async (envio) => {
    envioAtual.value = envio
    carregandoTexto.value = true
    try {
      const res = await arquivo(atual.value.id, envio.nome, soErros.value)
      texto.value = res.data?.texto || ''
    } finally {
      carregandoTexto.value = false
    }
  }

  const baixar = async () => {
    try {
      await baixarArquivo(atual.value.id, envioAtual.value.nome)
    } catch (e) {
      ElMessage.error(T('Error'))
    }
  }

  onMounted(carregar)
</script>

<style scoped>
  .diag-texto {
    flex: 1;
    margin: 0;
    padding: 8px;
    overflow: auto;
    font-size: 12px;
    line-height: 1.4;
    white-space: pre-wrap;
    word-break: break-all;
    background: var(--el-fill-color-light);
    border-radius: 4px;
  }
</style>
