import React from 'react'

const DataTable = ({ show, jsonData }) => {
  return (
    <div
      className='mt-3'
      style={{ display: show ? 'block' : 'none', width: '100%' }}
    >
      <table className='table table-bordered table-striped'>
        <thead className='thead-dark'>
          <tr>
            <th scope='col'>Index</th>
            <th scope='col'>Property Profiles</th>
          </tr>
        </thead>
        <tbody>
          {jsonData.map((item, index) => (
            <tr key={index}>
              <td>{index + 1}</td>
              <td>{JSON.stringify(item)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default DataTable
