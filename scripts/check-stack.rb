require 'yaml'
resources = YAML.load_file('deploy/aws/stack.yaml').fetch('Resources')
host = resources.fetch('Instance').fetch('Properties')
network = host.fetch('NetworkInterfaces').fetch(0)
abort 'Public IP' unless network.fetch('AssociatePublicIpAddress') == false
abort 'Require IMDSv2' unless host.fetch('MetadataOptions').fetch('HttpTokens') == 'required'
abort 'Disk encryption missing' unless host.fetch('BlockDeviceMappings').all? { |d| d.fetch('Ebs').fetch('Encrypted') == true }
abort 'Ingress rule' if resources.values.any? { |r| r['Type'] == 'AWS::EC2::SecurityGroupIngress' || r.fetch('Properties').key?('SecurityGroupIngress') }
puts 'Checked YAML, public IP, IMDSv2, disk encryption and ingress'
