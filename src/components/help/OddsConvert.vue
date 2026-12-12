<script setup>
import { computed, ref } from 'vue'
import { formatOdds, ODDS_FORMATS } from '../../utils/odds'

// 赔率换算：输入欧洲盘赔率，查看各格式与派彩
const eu = ref(1.85)
const stake = ref(100)
const valid = computed(() => Number(eu.value) > 1)
</script>

<template>
  <div class="conv">
    <div class="inputs">
      <label>{{ $t('Decimal odds') }} <input v-model.number="eu" type="number" min="1.01" step="0.01" /></label>
      <label>{{ $t('Stake') }} <input v-model.number="stake" type="number" min="0" /></label>
    </div>
    <table v-if="valid">
      <tr v-for="f in ODDS_FORMATS" :key="f.value">
        <td>{{ $t(f.label) }}</td>
        <td class="num">{{ formatOdds(Number(eu), f.value) }}</td>
      </tr>
    </table>
    <p v-if="valid" v-html="$t('Payout if won {pay}, net win {net}', { pay: `<b class=&quot;num&quot;>¥${(stake * eu).toFixed(2)}</b>`, net: `<b class=&quot;num&quot;>¥${(stake * (eu - 1)).toFixed(2)}</b>` })" />
    <p v-else class="err">{{ $t('Enter odds greater than 1') }}</p>
  </div>
</template>

<style scoped>
.conv {
  margin-top: 10px;
  padding: 12px;
  border-radius: 12px;
  background: var(--cell);
  font-size: 13px;
}
.inputs {
  display: flex;
  gap: 10px;
}
.inputs label {
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 4px;
  color: var(--text-2);
  font-size: 12px;
}
input {
  height: 32px;
  border: 0;
  border-radius: 8px;
  padding: 0 8px;
  background: var(--card);
  color: var(--text);
}
table {
  width: 100%;
  margin-top: 10px;
  border-collapse: collapse;
}
td {
  padding: 6px 4px;
  border-bottom: 1px solid var(--line);
}
td:last-child {
  text-align: right;
  font-weight: 600;
}
p {
  margin: 10px 0 0;
  color: var(--text-2);
}
.err {
  color: #f04848;
}
</style>
